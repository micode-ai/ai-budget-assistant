import { getRatesSafe, unitRate, applyUnitRate } from '../../../common/utils/fx';
import { logFireAndForget } from '../../../common/utils/fire-and-forget';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';

/** The budgets template collides with its footer after ~6 rows. */
const MAX_BUDGET_ROWS = 6;
type BudgetRow = {
  name: string;
  spent: number;
  limit: number;
  projected: number;
  elapsedFraction: number;
};

export const budgetsLoader: ChartLoader = {
  type: 'budgets',
  namesEncrypted: true,
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const list: any[] = await ctx.budgets.findAll(i.accountId, { isActive: true });
    if (list.length === 0) return { refusal: 'no_data' };
    const settled = await Promise.allSettled(
      list.map((b) => ctx.budgets.getProgress(i.accountId, b.id, anchor, now))
    );
    const warn = logFireAndForget(ctx.logger, 'ChartDataService.budgetProgress');
    const progress: any[] = settled.map((r) => {
      if (r.status === 'fulfilled') return r.value;
      warn(r.reason);
      return null;
    });

    const rates = list.some((b) => b.currencyCode !== i.currency)
      ? await getRatesSafe(ctx.exchangeRates, i.currency)
      : null;
    let fxApproximate = false;
    const rows: BudgetRow[] = [];
    list.forEach((b, idx) => {
      const p = progress[idx];
      if (!p) return;
      const rate = b.currencyCode === i.currency ? 1 : unitRate(b.currencyCode, i.currency, rates);
      if (rate === null) {
        fxApproximate = true;
        return;
      }
      const conv = (n: unknown) => (rate === 1 ? Number(n) : applyUnitRate(Number(n), rate));
      const start = new Date(p.periodStart).getTime();
      const end = new Date(p.periodEnd).getTime();
      const frac = end > start ? (now.getTime() - start) / (end - start) : 1;
      rows.push({
        name: b.name,
        spent: conv(p.spent),
        limit: conv(b.amount),
        projected: conv(p.projectedTotal ?? p.spent),
        elapsedFraction: Math.min(1, Math.max(0, frac)),
      });
    });
    if (rows.length === 0) return { refusal: 'no_data' };
    const used = (r: BudgetRow) => (r.limit > 0 ? r.spent / r.limit : 0);
    rows.sort((a, b) => used(b) - used(a));
    return { data: { kind: 'budgets', rows: rows.slice(0, MAX_BUDGET_ROWS) }, fxApproximate };
  },
};
