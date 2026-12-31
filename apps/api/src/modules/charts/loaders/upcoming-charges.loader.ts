import { loadPendingInstallments, loadUpcomingObligations } from '../../../common/utils/upcoming-obligations';
import { getRatesSafe, unitRate, applyUnitRate } from '../../../common/utils/fx';
import {
  recurringOccurrences,
  subscriptionOccurrences,
  type BillingCycle,
} from '../../../common/utils/cash-flow-dates';
import { shortDate, todayKey } from '../chart-period.util';
import type { UpcomingChargeRow } from '../chart-types';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2 } from './chart-loader';

const DAY_MS = 86_400_000;
const UPCOMING_DAYS = 30;
const MAX_UPCOMING_ROWS = 7;

export const upcomingChargesLoader: ChartLoader = {
  type: 'upcoming_charges',
  namesEncrypted: true,
  /**
   * Exactly the next 30 days (today .. today + 29) of tracked subscriptions, recurring-expense series and unpaid
   * instalment or advance payments, expanded with the same
   * `subscriptionOccurrences` / `recurringOccurrences` and selected the same way as `SafeToSpendService`
   * (active subscriptions; the latest live instance per `recurringId`). A weekly charge appears once per
   * renewal. Ignores the period.
   */
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const [y, m, d] = todayKey(new Date(), i.timezone).split('-').map(Number);
    // Subscription / recurring dates are `@db.Date` values (UTC midnight), so the window is UTC midnight too.
    const today = new Date(Date.UTC(y, m - 1, d));
    const horizon = new Date(Date.UTC(y, m - 1, d + UPCOMING_DAYS - 1));

    const [{ subscriptions: subs, recurring }, installments] = await Promise.all([
      loadUpcomingObligations(ctx.prisma, i.accountId),
      loadPendingInstallments(ctx.prisma, i.accountId, horizon, today),
    ]);
    const foreign =
      (subs as any[]).some((s) => s.currencyCode !== i.currency) ||
      recurring.some((e) => e.currencyCode !== i.currency) ||
      installments.some((p) => p.plan.currencyCode !== i.currency);
    const rates = foreign ? await getRatesSafe(ctx.exchangeRates, i.currency) : null;

    let fxApproximate = false;
    const all: UpcomingChargeRow[] = [];
    const push = (
      source: UpcomingChargeRow['source'],
      name: string | null,
      amount: unknown,
      currencyCode: string,
      dates: Date[]
    ) => {
      if (dates.length === 0) return;
      const rate = currencyCode === i.currency ? 1 : unitRate(currencyCode, i.currency, rates);
      if (rate === null) {
        fxApproximate = true;
        return;
      }
      const converted = round2(rate === 1 ? Number(amount) : applyUnitRate(Number(amount), rate));
      for (const date of dates) {
        // Round to the nearest UTC day: the local-time `addCycle` may drift an hour across a DST change.
        const key = new Date(Math.round(date.getTime() / DAY_MS) * DAY_MS)
          .toISOString()
          .slice(0, 10);
        all.push({
          date: key,
          dateLabel: shortDate(i.lang, key),
          name: name ?? '',
          amount: converted,
          source,
        });
      }
    };
    for (const s of subs as any[]) {
      push(
        'subscription',
        s.name,
        s.amount,
        s.currencyCode,
        subscriptionOccurrences(
          new Date(s.nextRenewalDate),
          s.billingCycle as BillingCycle,
          today,
          horizon,
          s.renewalDay
        )
      );
    }
    for (const e of recurring) {
      push(
        'recurring',
        e.description,
        e.amount,
        e.currencyCode,
        recurringOccurrences(new Date(e.date), e.recurringPeriod as string, today, horizon, e.recurringEndsOn, e.day)
      );
    }
    for (const p of installments) push('installment', p.plan.name, p.amount, p.plan.currencyCode, [new Date(p.dueDate)]);
    if (all.length === 0) return { refusal: 'no_data' };
    all.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
    return {
      data: {
        kind: 'upcoming_charges',
        total: round2(all.reduce((s, r) => s + r.amount, 0)),
        rows: all.slice(0, MAX_UPCOMING_ROWS),
        moreCount: Math.max(0, all.length - MAX_UPCOMING_ROWS),
      },
      fxApproximate,
    };
  },
};
