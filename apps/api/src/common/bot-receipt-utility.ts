import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { ServiceKind, UtilityDocumentReading } from '@budget/shared-types';
import { PrismaService } from '../database/prisma.service';
import { CacheService } from './cache/cache.service';
import { todayInTimezone } from '../modules/ai/utils/receipt-prompt.util';
import { DAY_MS, expensePayee, payeesLooselyMatch } from '../modules/anomaly/anomaly-helpers.util';
import { ExpenseDocumentsService } from '../modules/expenses/expense-documents.service';
import { describeDuplicate } from './bot-i18n/shared-messages';
import { InstallmentsService } from '../modules/installments/installments.service';
import { PaymentBillService, type PaymentBillFile } from '../modules/installments/payment-bill.service';
import { UsageTrackingService } from '../modules/subscriptions/usage-tracking.service';
import type { UpsertUtilityReadingDto } from '../modules/utilities/dto';
import { UtilitiesService } from '../modules/utilities/utilities.service';
import { UtilityDocumentService } from '../modules/utilities/utility-document.service';

/**
 * A utility bill or a supplier's payment schedule sent to a bot. The receipt scan says what the file is
 * (`documentKind`), so a shop receipt costs nothing extra; only such a document is read a second time.
 * A bill's consumption is saved with the expense the user confirms; a schedule is offered as a payment plan.
 */

const UTILITY_DOC_COST = 1;
const PLAN_OFFER_TTL_SEC = 1800;
const PLAN_BUSY_TTL_SEC = 60;
const NAME_MAX = 120;
/** A bill is dated when issued, the expense when paid: from a few days before the issue date to well past the due date. */
const TWIN_DAYS_BEFORE = 3;
const TWIN_DAYS_AFTER = 45;
/** A payment of the same amount this close to the due date is the same bill. */
const PLANNED_DAYS = 10;
const planOfferKey = (offerId: string) => `telegram:plan_offer:${offerId}`;
const planBusyKey = (offerId: string) => `telegram:plan_offer_busy:${offerId}`;

export interface PlanOffer {
  userId: string;
  accountId: string;
  /** The supplier, or what the receipt scan took for the seller. */
  name: string;
  service: ServiceKind;
  currencyCode: string;
  payments: { dueDate: string; amount: number; paid?: boolean }[];
}

/** The expense that already records this bill. */
export interface BillTwin {
  id: string;
  what: string;
}

export interface BillFacts {
  merchant?: string | null;
  provider?: string | null;
  amount: number;
  currencyCode: string;
  date?: string | null;
  dueDate?: string | null;
  periodEnd?: string | null;
}

/** A bill still to be paid, as the user confirmed it. */
export interface UpcomingBill {
  name: string;
  amount: number;
  currencyCode: string;
  dueDate: string;
  categoryId?: string | null;
  reading: UpsertUtilityReadingDto | null;
  file?: PaymentBillFile;
}

export interface TwinRow {
  id: string;
  merchant: string | null;
  description: string | null;
  amount: unknown;
  currencyCode: string;
  date: Date;
  category?: { systemKey: string | null } | null;
  utilityReading?: { periodEnd: Date | null } | null;
}

/**
 * Pure: which of the same-amount expenses is this bill. The supplier's name decides, nearest to the due date
 * first. Without a name match one single row is taken, if the amount has cents or it is filed under bills:
 * a round sum elsewhere repeats by chance.
 */
export function pickBillTwin(bill: BillFacts, rows: TwinRow[]): TwinRow | null {
  const day = (d: Date | null | undefined) => d?.toISOString().slice(0, 10);
  // A reading for another period is another month's bill of the same amount.
  const open = rows.filter((r) => {
    const end = day(r.utilityReading?.periodEnd);
    return !end || !bill.periodEnd || end === bill.periodEnd;
  });
  const names = [bill.merchant, bill.provider].filter((n): n is string => !!n?.trim());
  const target = new Date(bill.dueDate ?? bill.date ?? 0).getTime();
  const named = open
    .filter((r) => names.some((n) => payeesLooselyMatch(n, expensePayee(r))))
    .sort((a, b) => Math.abs(a.date.getTime() - target) - Math.abs(b.date.getTime() - target));
  if (named.length) return named[0];
  if (open.length !== 1) return null;
  return !Number.isInteger(bill.amount) || open[0].category?.systemKey === 'billsAndUtilities' ? open[0] : null;
}

export type CreatePlanResult =
  | { status: 'expired' | 'not_owner' | 'viewer' | 'failed' }
  /** `repeats`: a repeating expense in the plan's category may be the same bill. */
  | { status: 'created'; offer: PlanOffer; repeats: boolean };

/** What is saved with the expense, or null when the document gives no usable consumption. */
export function utilityReadingInput(
  doc: UtilityDocumentReading,
  expense: { amount: number; currencyCode: string },
): UpsertUtilityReadingDto | null {
  if (doc.type !== 'bill' || doc.consumption === null || !doc.kind || !doc.unit) return null;
  const sameCurrency = !doc.bill.currencyCode || doc.bill.currencyCode === expense.currencyCode;
  return {
    kind: doc.kind,
    consumption: doc.consumption,
    unit: doc.unit,
    periodStart: doc.periodStart,
    periodEnd: doc.periodEnd,
    meterFrom: doc.meterFrom,
    meterTo: doc.meterTo,
    // A fixed part in another currency, or above what was paid, cannot be taken off this expense.
    fixedCost: sameCurrency && doc.fixedCost !== null && doc.fixedCost < expense.amount ? doc.fixedCost : null,
    bill: doc.bill as unknown as Record<string, unknown>,
  };
}

@Injectable()
export class BotReceiptUtilityService {
  private readonly logger = new Logger(BotReceiptUtilityService.name);

  constructor(
    private readonly documents: UtilityDocumentService,
    private readonly utilities: UtilitiesService,
    private readonly installments: InstallmentsService,
    private readonly usage: UsageTrackingService,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly expenseDocuments: ExpenseDocumentsService,
    private readonly paymentBills: PaymentBillService,
  ) {}

  /** The expense that already records this bill, whatever its source, or null. Never throws. */
  async findTwin(owner: { userId: string; accountId: string }, bill: BillFacts): Promise<BillTwin | null> {
    const times = [bill.date, bill.dueDate].map((d) => (d ? new Date(d).getTime() : NaN)).filter((n) => !Number.isNaN(n));
    if (!times.length || !(bill.amount > 0)) return null;
    try {
      const rows = await this.prisma.expense.findMany({
        where: {
          accountId: owner.accountId,
          isDeleted: false,
          isPlanned: false,
          amount: bill.amount,
          currencyCode: bill.currencyCode,
          date: {
            gte: new Date(Math.min(...times) - TWIN_DAYS_BEFORE * DAY_MS),
            lte: new Date(Math.max(...times) + TWIN_DAYS_AFTER * DAY_MS),
          },
          OR: [{ isPrivate: false }, { userId: owner.userId }],
        },
        orderBy: { date: 'desc' },
        take: 20,
        select: {
          id: true, merchant: true, description: true, amount: true, currencyCode: true, date: true,
          category: { select: { systemKey: true } },
          utilityReading: { select: { periodEnd: true } },
        },
      });
      const twin = pickBillTwin(bill, rows);
      return twin
        ? { id: twin.id, what: describeDuplicate({ ...twin, amount: Number(twin.amount), date: twin.date.toISOString() }) }
        : null;
    } catch (e) {
      this.logger.warn(`bill twin lookup failed: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  }

  /** Is the bill's due date today or later, on the user's own calendar. */
  async isUpcoming(userId: string, dueDate: string | null | undefined): Promise<boolean> {
    if (!dueDate) return false;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }).catch(() => null);
    return dueDate >= todayInTimezone(user?.timezone);
  }

  /**
   * An unpaid bill becomes a plan of one payment: reminders, budgets and the forecast already know those, and
   * an expense appears when it is marked paid. A payment already planned for it takes the bill instead.
   */
  async scheduleBill(
    owner: { userId: string; accountId: string },
    bill: UpcomingBill,
  ): Promise<'created' | 'planned' | 'viewer' | 'failed'> {
    if (!(await this.canWrite(owner))) return 'viewer';
    try {
      const due = new Date(`${bill.dueDate}T00:00:00.000Z`).getTime();
      const planned = await this.prisma.installmentPayment.findFirst({
        where: {
          accountId: owner.accountId,
          status: 'pending',
          amount: bill.amount,
          dueDate: { gte: new Date(due - PLANNED_DAYS * DAY_MS), lte: new Date(due + PLANNED_DAYS * DAY_MS) },
          plan: { status: 'active', service: { not: null }, currencyCode: bill.currencyCode },
        },
        orderBy: { dueDate: 'asc' },
        select: { id: true },
      });
      let paymentId = planned?.id;
      if (!paymentId) {
        const categoryId = bill.categoryId || (await this.billsCategoryId(owner.accountId));
        const plan = await this.installments.create(owner.accountId, owner.userId, {
          name: bill.name.slice(0, NAME_MAX),
          currencyCode: bill.currencyCode,
          service: bill.reading?.kind ?? 'other',
          payments: [{ dueDate: bill.dueDate, amount: bill.amount }],
          ...(categoryId ? { categoryId } : {}),
        });
        paymentId = plan.payments[0].id;
      }
      // The payment is what matters; without its bill it only loses the consumption.
      await this.paymentBills
        .keep(owner.accountId, paymentId, bill.reading, bill.file)
        .catch((e) => this.logger.warn(`bill of a planned payment not kept: ${e instanceof Error ? e.message : String(e)}`));
      return planned ? 'planned' : 'created';
    } catch (e) {
      this.logger.warn(`bill scheduling failed: ${e instanceof Error ? e.message : String(e)}`);
      return 'failed';
    }
  }

  private async billsCategoryId(accountId: string): Promise<string | undefined> {
    const category = await this.prisma.category.findFirst({
      where: { accountId, systemKey: 'billsAndUtilities', type: 'expense', isDeleted: false, isArchived: false },
      select: { id: true },
    });
    return category?.id;
  }

  /** Puts the consumption, and the file, on an expense the user already has. No new expense. */
  async attachToExpense(
    owner: { userId: string; accountId: string },
    expenseId: string,
    input: UpsertUtilityReadingDto,
    file?: { imageBase64: string; mimeType: string },
  ): Promise<'saved' | 'viewer' | 'failed'> {
    if (!(await this.canWrite(owner))) return 'viewer';
    if (!(await this.saveReading(owner.accountId, expenseId, input))) return 'failed';
    if (file) {
      // The reading is what was asked for; a full or oversized attachment list does not undo it.
      await this.expenseDocuments
        .add(owner.accountId, expenseId, {
          name: file.mimeType === 'application/pdf' ? 'bill.pdf' : 'bill.jpg',
          mimeType: file.mimeType,
          dataBase64: file.imageBase64,
        })
        .catch((e) => this.logger.warn(`bill attach failed: ${e instanceof Error ? e.message : String(e)}`));
    }
    return 'saved';
  }

  private async canWrite(owner: { userId: string; accountId: string }): Promise<boolean> {
    const member = await this.prisma.accountMember.findFirst({
      where: { accountId: owner.accountId, userId: owner.userId, account: { archivedAt: null } },
      select: { role: true },
    });
    return !!member && member.role !== 'viewer';
  }

  /** Null when the AI limit is reached, the account is encrypted or the read failed: the receipt itself still works. */
  async read(file: { userId: string; accountId: string; base64: string; mimeType: string }): Promise<UtilityDocumentReading | null> {
    try {
      await this.usage.trackAiUsage(file.userId, 'utility_doc', UTILITY_DOC_COST, file.accountId);
    } catch {
      return null;
    }
    try {
      return await this.documents.read(file.accountId, { name: 'document', mimeType: file.mimeType, dataBase64: file.base64 });
    } catch (e) {
      this.logger.warn(`utility document read failed: ${e instanceof Error ? e.message : String(e)}`);
      await this.usage
        .refundAiUsage(file.userId, 'utility_doc', UTILITY_DOC_COST, file.accountId)
        .catch((err) => this.logger.warn(`utility_doc refund failed: ${err}`));
      return null;
    }
  }

  /** Never throws: the expense is already saved. */
  async saveReading(accountId: string, expenseId: string, input: UpsertUtilityReadingDto): Promise<boolean> {
    try {
      await this.utilities.upsert(accountId, expenseId, input);
      return true;
    } catch (e) {
      this.logger.warn(`utility reading save failed: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }

  async createPlanOffer(
    owner: { userId: string; accountId: string },
    doc: UtilityDocumentReading,
    fallback: { name: string; currencyCode: string },
  ): Promise<{ offerId: string; offer: PlanOffer } | null> {
    if (doc.type !== 'payment_plan' || doc.payments.length === 0) return null;
    const user = await this.prisma.user.findUnique({ where: { id: owner.userId }, select: { timezone: true } });
    const today = todayInTimezone(user?.timezone);
    const offer: PlanOffer = {
      ...owner,
      name: (doc.bill.provider || fallback.name).slice(0, NAME_MAX),
      service: doc.kind ?? 'other',
      currencyCode: doc.bill.currencyCode ?? fallback.currencyCode,
      // As in the app's form: a date that has passed was most likely paid already.
      payments: doc.payments.map((p) => (p.dueDate < today ? { ...p, paid: true } : p)),
    };
    const offerId = randomUUID().slice(0, 8);
    await this.cache.set<PlanOffer>(planOfferKey(offerId), offer, PLAN_OFFER_TTL_SEC);
    return { offerId, offer };
  }

  async createPlan(offerId: string, userId: string): Promise<CreatePlanResult> {
    const offer = await this.cache.get<PlanOffer>(planOfferKey(offerId));
    if (!offer) return { status: 'expired' };
    if (offer.userId !== userId) return { status: 'not_owner' };
    if (!(await this.canWrite(offer))) return { status: 'viewer' };
    // A double tap must not create two plans.
    if (!(await this.cache.setIfAbsent(planBusyKey(offerId), PLAN_BUSY_TTL_SEC))) return { status: 'expired' };
    try {
      const categoryId = await this.billsCategoryId(offer.accountId);
      await this.installments.create(offer.accountId, userId, {
        name: offer.name,
        currencyCode: offer.currencyCode,
        service: offer.service,
        payments: offer.payments,
        ...(categoryId ? { categoryId } : {}),
      });
      await this.cache.del(planOfferKey(offerId));
      return { status: 'created', offer, repeats: await this.hasRepeat(offer.accountId, categoryId) };
    } catch (e) {
      this.logger.warn(`payment plan create failed: ${e instanceof Error ? e.message : String(e)}`);
      await this.cache.del(planBusyKey(offerId));
      return { status: 'failed' };
    }
  }

  async dropPlanOffer(offerId: string, userId: string): Promise<boolean> {
    const offer = await this.cache.get<PlanOffer>(planOfferKey(offerId));
    if (offer && offer.userId !== userId) return false;
    await this.cache.del(planOfferKey(offerId));
    return true;
  }

  private async hasRepeat(accountId: string, categoryId: string | undefined): Promise<boolean> {
    if (!categoryId) return false;
    const row = await this.prisma.expense
      .findFirst({ where: { accountId, categoryId, isRecurring: true, isDeleted: false }, select: { id: true } })
      .catch(() => null);
    return !!row;
  }
}
