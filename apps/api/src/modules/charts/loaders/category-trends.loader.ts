import { toIntlLocale } from '../../../common/utils/app-locale';
import { dayKeyOf, totalsByParentCategory } from '../chart-aggregation.util';
import { addDays, daysBetween, midpoint, monthWindowFor, todayKey } from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2, sumMap, utcDate } from './chart-loader';

export const categoryTrendsLoader: ChartLoader = {
  type: 'category_trends',
  namesEncrypted: true,
  /**
   * Top parent categories over the last 6 financial months ending with the current one (the period is
   * ignored): a sparkline each, the latest month and its change vs the earlier drawn months' average.
   * Same spend rules as by_category; months before the account's first transaction are not drawn.
   */
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const today = todayKey(now, i.timezone);
    const wins = [-5, -4, -3, -2, -1, 0].map((d) => monthWindowFor(now, i.timezone, anchor, d));
    const to = wins[5].to < today ? wins[5].to : today;

    const all = await ctx.loadRange(i.accountId, i.currency, wins[0].from, to);
    if (all.empty) return { refusal: 'no_data' };
    const firstDay = [...all.rows, ...all.refunds].map((r) => dayKeyOf(r.date)).sort()[0];
    if (!firstDay) return { refusal: 'no_data' };
    const drawn = wins.filter((w) => w.to >= firstDay);
    if (drawn.length < 2) return { refusal: 'no_data' };

    const byId = await ctx.loadCategoryIndex(i.accountId);
    const within = (d: Date, w: { from: string; to: string }): boolean => {
      const k = dayKeyOf(d);
      return k >= w.from && k <= w.to;
    };
    const perMonth = drawn.map((w) =>
      totalsByParentCategory(
        all.rows.filter((r) => within(r.date, w)),
        all.refunds.filter((r) => within(r.date, w)),
        (id) => byId.get(id)?.parentId ?? null
      )
    );
    // The running month is partial: compare it with the earlier months' first N days (N = days elapsed
    // in the current one), so a steady spender reads ~0% and not a false drop.
    const elapsedDays = daysBetween(wins[5].from, to) + 1;
    const parentOf = (id: string) => byId.get(id)?.parentId ?? null;
    const earlierToDate = drawn.slice(0, -1).map((w) => {
      const cut = addDays(w.from, elapsedDays - 1);
      const end = cut < w.to ? cut : w.to;
      return totalsByParentCategory(
        all.rows.filter((r) => dayKeyOf(r.date) >= w.from && dayKeyOf(r.date) <= end),
        all.refunds.filter((r) => dayKeyOf(r.date) >= w.from && dayKeyOf(r.date) <= end),
        parentOf
      );
    });
    const sums = new Map<string | null, number>();
    for (const m of perMonth) for (const [k, v] of m) sums.set(k, (sums.get(k) ?? 0) + v);
    const ranked = [...sums.entries()]
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    if (ranked.length === 0) return { refusal: 'no_data' };

    const rows = ranked.map(([id]) => {
      const points = perMonth.map((m) => round2(m.get(id) ?? 0));
      const latest = Math.max(0, points[points.length - 1]);
      const avg =
        earlierToDate.reduce((s, m) => s + Math.max(0, m.get(id) ?? 0), 0) / earlierToDate.length;
      return {
        name: ctx.categoryName(i.lang, byId, id),
        points,
        latest,
        changePct: avg > 0 ? Math.round(((latest - avg) / avg) * 100) : null,
      };
    });
    const total = Math.max(0, round2(sumMap(perMonth[perMonth.length - 1])));
    const locale = toIntlLocale(i.lang);
    const short = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
    const long = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
    return {
      data: {
        kind: 'category_trends',
        total,
        monthLabel: long.format(utcDate(midpoint(drawn[drawn.length - 1]))),
        monthLabels: drawn.map((w) => short.format(utcDate(midpoint(w)))),
        rows,
      },
      fxApproximate: all.fxApproximate,
    };
  },
};
