import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CacheService } from '../../common/cache/cache.service';
import * as ni18n from '../notifications/notification-i18n';
import { paginateById } from '../../common/utils/paginate';
import { namesMatch, EARLY_PAY_DAYS } from '../insights/bills-checklist.util';

const BATCH_SIZE = 500;
const DAY_MS = 86_400_000;
/** A missed cron day still reminds; an occurrence older than this is left alone. */
export const REMIND_GRACE_DAYS = 3;
/** Dedup key lifetime: longer than any gap between two occurrences we remind about. */
const DEDUP_TTL_SEC = 40 * 24 * 3600;

type RecurringPeriod = 'weekly' | 'monthly' | 'yearly';

export function addPeriod(date: Date, period: RecurringPeriod): Date {
  const next = new Date(date);
  if (period === 'weekly') next.setDate(next.getDate() + 7);
  else if (period === 'monthly') next.setMonth(next.getMonth() + 1);
  else next.setFullYear(next.getFullYear() + 1);
  return next;
}

/**
 * The series' latest due date on or before `today` (strictly after the last instance), or null
 * when the next one is still ahead. Without auto-logging the template no longer moves when a bill
 * is paid by a bank push or an import, so the current occurrence is stepped forward from it.
 */
export function currentOccurrence(lastDate: Date, period: RecurringPeriod, today: Date): Date | null {
  let next = addPeriod(lastDate, period);
  if (next > today) return null;
  for (let after = addPeriod(next, period); after <= today; after = addPeriod(after, period)) next = after;
  return next;
}

function isoDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fetchRecurringPage(prisma: PrismaService, cursor: string | undefined) {
  return prisma.expense.findMany({
    where: {
      isRecurring: true,
      isDeleted: false,
      recurringId: { not: null },
      recurringPeriod: { not: null },
      account: LIVE_ACCOUNT,
    },
    select: {
      id: true,
      recurringId: true,
      recurringPeriod: true,
      date: true,
      userId: true,
      accountId: true,
      amount: true,
      currencyCode: true,
      description: true,
      merchant: true,
      encryptedPayload: true,
    },
    take: BATCH_SIZE,
    orderBy: { id: 'asc' },
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
}

type RecurringRow = Awaited<ReturnType<typeof fetchRecurringPage>>[number];

/**
 * Recurring-expense series REMIND, they do not auto-log (ABA-945). Subscriptions keep auto-logging
 * (`SubscriptionRenewalCron`): their price is fixed. A recurring bill — water, electricity, gas —
 * varies, and a clone booked with last month's amount ticked the bills checklist before anything
 * was paid and doubled the bank-push or imported payment of the same bill.
 */
@Injectable()
export class ExpenseRecurringCron {
  private readonly logger = new Logger(ExpenseRecurringCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly cache: CacheService,
  ) {}

  /**
   * Runs daily at 08:00 UTC. For each series (latest-dated row per `recurringId`), finds the
   * current occurrence; when it is at most REMIND_GRACE_DAYS old and no payment settles it yet,
   * sends one "time to pay" push per occurrence.
   */
  @Cron('0 8 * * *')
  async handleRecurringExpenses() {
    this.logger.log('Running recurring expense reminders...');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Streamed in id-ordered batches, so a row's recency is decided by comparing its own date,
    // never by scan order (latest-date wins, compared per row).
    const pages = paginateById((cursor) => fetchRecurringPage(this.prisma, cursor), BATCH_SIZE);
    const latestByRecurringId = new Map<string, RecurringRow>();
    for await (const batch of pages) {
      for (const exp of batch) {
        if (!exp.recurringId) continue;
        const existing = latestByRecurringId.get(exp.recurringId);
        if (!existing || exp.date > existing.date) latestByRecurringId.set(exp.recurringId, exp);
      }
    }

    let reminded = 0;
    for (const [recurringId, template] of latestByRecurringId) {
      try {
        const period = template.recurringPeriod as RecurringPeriod;
        const lastDate = new Date(template.date);
        lastDate.setHours(0, 0, 0, 0);
        const due = currentOccurrence(lastDate, period, today);
        if (!due || today.getTime() - due.getTime() > REMIND_GRACE_DAYS * DAY_MS) continue;

        if (await this.isSettled(template, due)) continue;

        // One push per occurrence. A Redis outage returns false and skips it: a missed reminder
        // costs one glance, a repeated one every morning costs the user's trust.
        if (!(await this.cache.setIfAbsent(`recurring-due:${recurringId}:${isoDay(due)}`, DEDUP_TTL_SEC))) continue;

        // An E2EE row's description is blanked; say nothing rather than send ciphertext.
        const description = template.encryptedPayload ? '' : template.description || template.merchant || '';
        const params = {
          description,
          amount: Number(template.amount).toFixed(2),
          currencyCode: template.currencyCode,
          period,
        };
        await this.notificationsService.sendToUser(
          template.userId,
          (lang) => ni18n.recurringExpenseTitle(lang, params),
          (lang) => ni18n.recurringExpenseBody(lang, params),
          { kind: 'recurring_due', expenseRecurringId: recurringId, recurringPeriod: period, dueDate: isoDay(due) },
          'recurring_expense',
        );
        reminded++;
      } catch (err) {
        this.logger.warn(`Failed to remind recurring series ${recurringId}: ${err}`);
      }
    }

    this.logger.log(`Recurring expense reminders complete — sent ${reminded}`);
  }

  /**
   * Already paid: an instance of the series (the app's "Record") or a payment whose name matches
   * the series at any amount (bank push, import, manual), dated at most EARLY_PAY_DAYS before due.
   */
  private async isSettled(template: RecurringRow, due: Date): Promise<boolean> {
    const since = new Date(due.getTime() - EARLY_PAY_DAYS * DAY_MS);
    const label = template.encryptedPayload ? '' : template.description || template.merchant || '';
    const candidates = await this.prisma.expense.findMany({
      where: {
        accountId: template.accountId,
        isDeleted: false,
        isPlanned: false,
        isDebtRepayment: false,
        date: { gte: since },
        id: { not: template.id },
      },
      select: { recurringId: true, description: true, merchant: true },
      take: 500,
    });
    return candidates.some(
      (e) => e.recurringId === template.recurringId || (label !== '' && namesMatch(label, e.merchant, e.description)),
    );
  }
}
