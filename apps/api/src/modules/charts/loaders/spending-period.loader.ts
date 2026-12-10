import { bucketByDay } from '../chart-aggregation.util';
import {
  addDays,
  daysBetween,
  mondayOf,
  periodTitle,
  resolveWindow,
  slotsOf,
  todayKey,
} from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2, sumMap } from './chart-loader';

export const spendingPeriodLoader: ChartLoader = {
  type: 'spending_period',
  namesEncrypted: false,
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const w = resolveWindow(i.req, now, i.timezone, anchor);
    const today = todayKey(now, i.timezone);

    const cur = await ctx.loadRange(i.accountId, i.currency, w.from, w.to);
    if (cur.empty) return { refusal: 'no_data' };

    // A window still running is compared with the same number of elapsed days of the previous one.
    const elapsedEnd = today >= w.from && today < w.to ? today : w.to;
    const elapsedDays = Math.max(1, daysBetween(w.from, elapsedEnd) + 1);
    const sameLenEnd = addDays(w.prevFrom, elapsedDays - 1);
    const prevEnd = sameLenEnd < w.prevTo ? sameLenEnd : w.prevTo;
    const prev = await ctx.loadRange(i.accountId, i.currency, w.prevFrom, prevEnd);
    const prevTotal = sumMap(bucketByDay(prev.rows, prev.refunds, w.prevFrom, prevEnd));

    // Only days that have happened are drawn; w.to is the title's end only.
    const daily = bucketByDay(cur.rows, cur.refunds, w.from, elapsedEnd);
    const total = Math.max(0, round2(sumMap(daily)));
    if (total <= 0) return { refusal: 'no_data' };
    const curToDate = Math.max(
      0,
      round2(sumMap(bucketByDay(cur.rows, cur.refunds, w.from, elapsedEnd)))
    );
    const changePct =
      prevTotal > 0 ? Math.round(((curToDate - prevTotal) / prevTotal) * 100) : null;

    // Slots cover the whole window; buckets (the drawn bars) only the elapsed ones.
    const slots = slotsOf(i.lang, w);
    const slotKey = (k: string): string =>
      w.bucket === 'day' ? k : w.bucket === 'week' ? mondayOf(k) : `${k.slice(0, 7)}-01`;
    const sums = new Map<string, number>();
    for (const [k, v] of daily) sums.set(slotKey(k), (sums.get(slotKey(k)) ?? 0) + v);
    const todaySlot = slotKey(today);
    const buckets = slots
      .filter((s) => s.start <= elapsedEnd)
      .map((s) => ({
        label: s.label,
        amount: round2(sums.get(s.start) ?? 0),
        isToday: s.start === todaySlot,
      }));
    const average = round2(
      total / (w.bucket === 'day' ? elapsedDays : Math.max(1, buckets.length))
    );

    return {
      data: {
        kind: 'spending_period',
        title: periodTitle(i.lang, i.req.period, w.from, w.to, today),
        total,
        changePct,
        buckets,
        average,
        bucket: w.bucket,
        slotCount: slots.length,
        slotLabels: slots.map((s) => s.label),
      },
      fxApproximate: cur.fxApproximate || prev.fxApproximate,
    };
  },
};
