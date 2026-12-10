import { topWithOther, totalsByParentCategory } from '../chart-aggregation.util';
import { chartLabel } from '../chart-labels';
import { periodTitle, resolveWindow, todayKey } from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2 } from './chart-loader';

export const byCategoryLoader: ChartLoader = {
  type: 'by_category',
  namesEncrypted: true,
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const w = resolveWindow(i.req, new Date(), i.timezone, anchor);
    const cur = await ctx.loadRange(i.accountId, i.currency, w.from, w.to);
    if (cur.empty) return { refusal: 'no_data' };

    const byId = await ctx.loadCategoryIndex(i.accountId);
    const totals = totalsByParentCategory(
      cur.rows,
      cur.refunds,
      (id) => byId.get(id)?.parentId ?? null
    );
    const total = Math.max(0, round2([...totals.values()].reduce((s, v) => s + v, 0)));
    if (total <= 0) return { refusal: 'no_data' };
    const rows = topWithOther(
      totals,
      (id) => ctx.categoryName(i.lang, byId, id),
      chartLabel(i.lang, 'other'),
      6
    );
    if (rows.length === 0) return { refusal: 'no_data' };

    return {
      data: {
        kind: 'by_category',
        title: periodTitle(i.lang, i.req.period, w.from, w.to, todayKey(new Date(), i.timezone)),
        total,
        rows,
      },
      fxApproximate: cur.fxApproximate,
    };
  },
};
