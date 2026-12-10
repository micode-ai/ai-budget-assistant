import { toIntlLocale } from '../../../common/utils/app-locale';
import { bucketByDay } from '../chart-aggregation.util';
import { addDays, mondayOf, periodTitle, resolveWindow, todayKey } from '../chart-period.util';
import type { ChartRequest, SpendingCalendarCell } from '../chart-types';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2, sumMap, utcDate } from './chart-loader';

export const spendingCalendarLoader: ChartLoader = {
  type: 'spending_calendar',
  namesEncrypted: false,
  /**
   * Day grid of one financial month (this or last; every other period maps to this month). Only elapsed
   * days are read and given an amount: a day after today is `amount: null`, never 0.
   */
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const today = todayKey(now, i.timezone);
    const req: ChartRequest = {
      type: 'spending_calendar',
      period: i.req.period === 'last_month' ? 'last_month' : 'this_month',
    };
    const w = resolveWindow(req, now, i.timezone, anchor);
    const elapsedEnd = today < w.to ? today : w.to;
    if (elapsedEnd < w.from) return { refusal: 'no_data' };

    const cur = await ctx.loadRange(i.accountId, i.currency, w.from, elapsedEnd);
    if (cur.empty) return { refusal: 'no_data' };
    const daily = bucketByDay(cur.rows, cur.refunds, w.from, elapsedEnd);
    const total = Math.max(0, round2(sumMap(daily)));
    if (total <= 0) return { refusal: 'no_data' };

    const perWeekday = new Array<number>(7).fill(0);
    const occurrences = new Array<number>(7).fill(0);
    let topDayAmount = 0;
    for (const [k, v] of daily) {
      const spend = Math.max(0, v);
      const wd = (new Date(utcDate(k)).getUTCDay() + 6) % 7;
      perWeekday[wd] += spend;
      occurrences[wd] += 1;
      topDayAmount = Math.max(topDayAmount, spend);
    }
    // Priciest weekday = highest average per occurrence within the elapsed days (not the sum, which
    // favours a weekday that simply occurred more often).
    const avgOf = (d: number) => (occurrences[d] > 0 ? perWeekday[d] / occurrences[d] : 0);
    let topWeekday = 0;
    for (let d = 1; d < 7; d++) if (avgOf(d) > avgOf(topWeekday)) topWeekday = d;

    const weeks: (SpendingCalendarCell | null)[][] = [];
    for (let m = mondayOf(w.from); m <= w.to; m = addDays(m, 7)) {
      const week: (SpendingCalendarCell | null)[] = [];
      for (let d = 0; d < 7; d++) {
        const k = addDays(m, d);
        week.push(
          k < w.from || k > w.to
            ? null
            : {
                day: Number(k.slice(8, 10)),
                amount: k <= elapsedEnd ? Math.max(0, daily.get(k) ?? 0) : null,
              }
        );
      }
      weeks.push(week);
    }

    const locale = toIntlLocale(i.lang);
    // 2024-01-01 is a Monday.
    const weekdayOf = (style: 'short' | 'long', d: number) =>
      new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(
        utcDate(addDays('2024-01-01', d))
      );
    return {
      data: {
        kind: 'spending_calendar',
        title: periodTitle(i.lang, req.period, w.from, w.to, today),
        total,
        weekdayLabels: [0, 1, 2, 3, 4, 5, 6].map((d) => weekdayOf('short', d)),
        topWeekday,
        topWeekdayName: weekdayOf('long', topWeekday),
        topDayAmount: round2(topDayAmount),
        weeks,
      },
      fxApproximate: cur.fxApproximate,
    };
  },
};
