import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2 } from './chart-loader';

export const safeToSpendLoader: ChartLoader = {
  type: 'safe_to_spend',
  namesEncrypted: false,
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const s = await ctx.safeToSpend.compute(i.accountId, i.userId, i.currency);
    if (s.walletBalanceUnset) return { refusal: 'balance_unset' };
    const b = s.breakdown;
    return {
      data: {
        kind: 'safe_to_spend',
        wallet: b.walletBalance,
        // Same terms as computeSafeToSpend's projectedObligations (the buffer is NOT part of it), so wallet - obligations + income = spendable.
        obligations: round2(
          Math.max(0, b.upcomingSubscriptions) +
            Math.max(0, b.upcomingRecurring) +
            Math.max(0, b.upcomingInstallments ?? 0) +
            Math.max(0, b.goalContributions)
        ),
        expectedIncome: b.expectedIncome,
        spendable: s.projectedAvailable,
        perDay: s.safeToSpendToday,
        daysLeft: s.daysRemaining,
      },
      fxApproximate: !!s.fxApproximate,
    };
  },
};
