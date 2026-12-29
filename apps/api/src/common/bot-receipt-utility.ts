import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { ServiceKind, UtilityDocumentReading } from '@budget/shared-types';
import { PrismaService } from '../database/prisma.service';
import { CacheService } from './cache/cache.service';
import { todayInTimezone } from '../modules/ai/utils/receipt-prompt.util';
import { InstallmentsService } from '../modules/installments/installments.service';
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
  ) {}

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
    const member = await this.prisma.accountMember.findFirst({
      where: { accountId: offer.accountId, userId, account: { archivedAt: null } },
      select: { role: true },
    });
    if (!member || member.role === 'viewer') return { status: 'viewer' };
    // A double tap must not create two plans.
    if (!(await this.cache.setIfAbsent(planBusyKey(offerId), PLAN_BUSY_TTL_SEC))) return { status: 'expired' };
    try {
      const category = await this.prisma.category.findFirst({
        where: { accountId: offer.accountId, systemKey: 'billsAndUtilities', type: 'expense', isDeleted: false, isArchived: false },
        select: { id: true },
      });
      await this.installments.create(offer.accountId, userId, {
        name: offer.name,
        currencyCode: offer.currencyCode,
        service: offer.service,
        payments: offer.payments,
        ...(category ? { categoryId: category.id } : {}),
      });
      await this.cache.del(planOfferKey(offerId));
      return { status: 'created', offer, repeats: await this.hasRepeat(offer.accountId, category?.id) };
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
