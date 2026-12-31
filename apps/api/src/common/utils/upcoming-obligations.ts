import { EXCLUDE_SPLIT_RECEIVABLE } from './expense-filters';
import { seriesDay } from './cash-flow-dates';

export interface UpcomingSubscriptionRow {
  name: string;
  amount: unknown;
  currencyCode: string;
  billingCycle: string;
  nextRenewalDate: Date;
  renewalDay?: number | null;
}

export interface UpcomingRecurringRow {
  recurringId: string | null;
  recurringPeriod: string | null;
  recurringEndsOn?: Date | null;
  date: Date;
  amount: unknown;
  currencyCode: string;
  description: string | null;
  /** The series' own day of month, from all its rows. */
  day: number;
}

/**
 * The ONE selection of which known future charges count: active subscriptions, plus the latest live
 * instance of every recurring-expense series (the template the 08:00 cron clones). `parts` skips a query
 * the caller does not need. Shared by
 * `SafeToSpendService` and the bot upcoming-charges chart; each keeps its own window logic.
 */
export async function loadUpcomingObligations(
  prisma: any,
  accountId: string,
  parts: { subscriptions?: boolean; recurring?: boolean } = {}
): Promise<{ subscriptions: UpcomingSubscriptionRow[]; recurring: UpcomingRecurringRow[] }> {
  const wantSubs = parts.subscriptions !== false;
  const wantRecurring = parts.recurring !== false;
  const [subscriptions, allRecurring] = await Promise.all([
    !wantSubs ? [] : prisma.userSubscription.findMany({
      where: { accountId, isActive: true },
      select: {
        name: true,
        amount: true,
        currencyCode: true,
        billingCycle: true,
        nextRenewalDate: true,
        renewalDay: true,
      },
    }),
    !wantRecurring ? [] : prisma.expense.findMany({
      where: {
        accountId,
        isRecurring: true,
        isDeleted: false,
        // see common/utils/expense-filters.ts for the full rationale
        ...EXCLUDE_SPLIT_RECEIVABLE,
        recurringId: { not: null },
        recurringPeriod: { not: null },
      },
      select: {
        recurringId: true,
        recurringPeriod: true,
        recurringEndsOn: true,
        date: true,
        amount: true,
        currencyCode: true,
        description: true,
      },
      orderBy: { date: 'desc' },
    }),
  ]);

  const series = new Map<string, UpcomingRecurringRow[]>();
  for (const exp of allRecurring as UpcomingRecurringRow[]) {
    if (!exp.recurringId) continue;
    const rows = series.get(exp.recurringId);
    if (rows) rows.push(exp);
    else series.set(exp.recurringId, [exp]);
  }
  return {
    subscriptions: subscriptions as UpcomingSubscriptionRow[],
    recurring: [...series.values()].map((rows) => ({ ...rows[0], day: seriesDay(rows.map((r) => new Date(r.date))) })),
  };
}

export interface PendingInstallmentRow {
  amount: unknown;
  dueDate: Date;
  plan: { name: string; currencyCode: string; categoryId: string | null };
}

/** Unpaid payments of active instalment and advance-payment plans due by `until`; overdue ones are still owed. */
export async function loadPendingInstallments(
  prisma: any,
  accountId: string,
  until: Date,
  from?: Date,
): Promise<PendingInstallmentRow[]> {
  return prisma.installmentPayment.findMany({
    where: { accountId, status: 'pending', dueDate: { ...(from ? { gte: from } : {}), lte: until }, plan: { status: 'active' } },
    select: { amount: true, dueDate: true, plan: { select: { name: true, currencyCode: true, categoryId: true } } },
  });
}
