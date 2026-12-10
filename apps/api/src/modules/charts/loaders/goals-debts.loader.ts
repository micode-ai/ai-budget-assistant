import { getRatesSafe, unitRate, applyUnitRate } from '../../../common/utils/fx';
import { chartLabel } from '../chart-labels';
import type { GoalsDebtsData } from '../chart-types';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2 } from './chart-loader';

const MAX_GOALS = 4;

export const goalsDebtsLoader: ChartLoader = {
  type: 'goals_debts',
  namesEncrypted: true,
  /**
   * Active goals (percent capped at 100) and open debts, in the user's currency. Debts come from
   * `DebtsService.getDebtSummary` (remaining = amount - repayments): a fully repaid debt has
   * `remainingAmount` 0 and is dropped. Ignores the period.
   */
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const [goalRows, summary] = await Promise.all([
      ctx.prisma.savingsGoal.findMany({
        where: { accountId: i.accountId, status: 'active' },
        select: {
          name: true,
          targetAmount: true,
          currentAmount: true,
          currencyCode: true,
          deadline: true,
        },
        orderBy: { deadline: 'asc' },
      }),
      ctx.debts.getDebtSummary(i.accountId),
    ]);

    const foreign =
      (goalRows as any[]).some((g) => g.currencyCode !== i.currency) ||
      [...summary.lent, ...summary.borrowed].some((d: any) => d.currencyCode !== i.currency);
    const rates = foreign ? await getRatesSafe(ctx.exchangeRates, i.currency) : null;
    let fxApproximate = false;
    const rateOf = (code: string): number | null => {
      const r = code === i.currency ? 1 : unitRate(code, i.currency, rates);
      if (r === null) fxApproximate = true;
      return r;
    };
    const conv = (n: unknown, r: number) =>
      round2(r === 1 ? Number(n) : applyUnitRate(Number(n), r));

    const goals: GoalsDebtsData['goals'] = [];
    for (const g of goalRows as any[]) {
      const target = Number(g.targetAmount);
      const current = Number(g.currentAmount);
      const r = rateOf(g.currencyCode);
      if (r === null || !(target > 0)) continue;
      goals.push({
        name: g.name,
        current: conv(current, r),
        target: conv(target, r),
        pct: Math.min(100, Math.max(0, Math.round((current / target) * 100))),
      });
    }

    let lentRemaining = 0;
    let borrowedRemaining = 0;
    const byContact = new Map<
      string,
      { name: string; remaining: number; direction: 'lent' | 'borrowed' }
    >();
    const open = (list: any[], direction: 'lent' | 'borrowed') => {
      for (const d of list) {
        if (!(Number(d.remainingAmount) > 0)) continue;
        const r = rateOf(d.currencyCode);
        if (r === null) continue;
        const remaining = conv(d.remainingAmount, r);
        if (direction === 'lent') lentRemaining += remaining;
        else borrowedRemaining += remaining;
        // getDebtSummary falls back to the literal 'Unknown' for a missing contact name.
        const name = !d.contactName || d.contactName === 'Unknown' ? '' : String(d.contactName);
        const key = `${direction}:${name.trim().toLowerCase()}`;
        const prev = byContact.get(key);
        if (prev) prev.remaining = round2(prev.remaining + remaining);
        else
          byContact.set(key, {
            name: name || chartLabel(i.lang, 'unnamedDebt'),
            remaining,
            direction,
          });
      }
    };
    open(summary.lent as any[], 'lent');
    open(summary.borrowed as any[], 'borrowed');

    const top = [...byContact.values()].sort((a, b) => b.remaining - a.remaining).slice(0, 3);
    const debts =
      top.length > 0
        ? {
            lentRemaining: round2(lentRemaining),
            borrowedRemaining: round2(borrowedRemaining),
            top,
          }
        : null;
    if (goals.length === 0 && !debts) return { refusal: 'no_data' };
    return {
      data: { kind: 'goals_debts', goals: goals.slice(0, MAX_GOALS), debts },
      fxApproximate,
    };
  },
};
