import { toIntlLocale } from '../../../common/utils/app-locale';
import { bucketByDay } from '../chart-aggregation.util';
import { daysBetween, midpoint, monthWindowFor, todayKey } from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2, utcDate } from './chart-loader';

export const monthVsMonthLoader: ChartLoader = {
  type: 'month_vs_month',
  namesEncrypted: false,
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const today = todayKey(now, i.timezone);
    const cur = monthWindowFor(now, i.timezone, anchor, 0);
    const prev = monthWindowFor(now, i.timezone, anchor, -1);

    const all = await ctx.loadRange(i.accountId, i.currency, prev.from, cur.to);
    if (all.empty) return { refusal: 'no_data' };

    const curLen = daysBetween(cur.from, cur.to) + 1;
    const prevLen = daysBetween(prev.from, prev.to) + 1;
    const dayOfMonth = Math.min(curLen, Math.max(1, daysBetween(cur.from, today) + 1));

    const cumulative = (from: string, to: string, upTo: number): number[] => {
      let run = 0;
      return [...bucketByDay(all.rows, all.refunds, from, to).values()]
        .slice(0, upTo)
        .map((v) => (run = round2(run + v)));
    };
    const currentCumulative = cumulative(cur.from, cur.to, dayOfMonth);
    const previousCumulative = cumulative(prev.from, prev.to, prevLen);
    // Every row may have been dropped for lack of a rate: never draw two flat zero lines.
    if (currentCumulative.every((v) => v === 0) && previousCumulative.every((v) => v === 0)) {
      return { refusal: 'no_data' };
    }
    const monthLabel = (w: { from: string; to: string }) =>
      new Intl.DateTimeFormat(toIntlLocale(i.lang), { month: 'long', timeZone: 'UTC' }).format(
        utcDate(midpoint(w))
      );

    return {
      data: {
        kind: 'month_vs_month',
        currentLabel: monthLabel(cur),
        previousLabel: monthLabel(prev),
        currentCumulative,
        previousCumulative,
        dayOfMonth,
        currentTotal: currentCumulative[currentCumulative.length - 1] ?? 0,
        previousToSameDay: previousCumulative[Math.min(dayOfMonth, prevLen) - 1] ?? 0,
      },
      fxApproximate: all.fxApproximate,
    };
  },
};
