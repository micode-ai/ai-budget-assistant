import { groupMerchantTotals, topWithOther } from '../chart-aggregation.util';
import { chartLabel } from '../chart-labels';
import { periodTitle, resolveWindow, todayKey } from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2 } from './chart-loader';

export const topMerchantsLoader: ChartLoader = {
  type: 'top_merchants',
  namesEncrypted: true,
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const w = resolveWindow(i.req, now, i.timezone, anchor);
    const cur = await ctx.loadRange(i.accountId, i.currency, w.from, w.to, true);
    if (cur.empty) return { refusal: 'no_data' };

    // Like the app's by-merchant donut: gross spend per merchant, no refund netting.
    const { groups, noMerchantAmount } = groupMerchantTotals(cur.rows);
    const totals = new Map<string | null, number>(groups.map((g) => [g.key, g.amount]));
    const label = new Map(groups.map((g) => [g.key, g.merchant]));
    const rows = topWithOther(
      totals,
      (key) => label.get(key as string) ?? chartLabel(i.lang, 'unnamed'),
      chartLabel(i.lang, 'other'),
      6
    );
    const total = round2(rows.reduce((s, r) => s + r.amount, 0));
    if (rows.length === 0 || total <= 0) return { refusal: 'no_data' };

    return {
      data: {
        kind: 'top_merchants',
        title: periodTitle(i.lang, i.req.period, w.from, w.to, todayKey(now, i.timezone)),
        total,
        rows,
        noMerchantAmount,
      },
      fxApproximate: cur.fxApproximate,
    };
  },
};
