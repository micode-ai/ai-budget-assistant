import { useMemo } from 'react';
import { Platform } from 'react-native';
import { pullStampForAccount } from '@/features/dashboard/dataReadiness';
import { computeEmergencyRunway, type EmergencyRunway } from '@budget/shared-utils';
import { useExpenseStore } from '@/stores/expenseStore';
import { useWalletStore } from '@/stores/walletStore';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { filterConsumption } from '@/utils/consumption';

export interface UseEmergencyRunwayResult {
  data: EmergencyRunway | null;
  currency: string;
}

/**
 * Deterministic, device-side (ABA-880). Liquid money is the account's wallet
 * balance across currencies; spend is the account's last full months of
 * expenses. Planned, deleted, debt and split-receivable rows are not spending.
 * Returns null data when there is no wallet at all or the expenses are not loaded yet, so callers hide the card.
 */
export function useEmergencyRunway(): UseEmergencyRunwayResult {
  const rawExpenses = useExpenseStore((s) => s.expenses);
  const walletSummary = useWalletStore((s) => s.walletSummary);
  const user = useAuthStore((s) => s.user);
  const rates = useExchangeRateStore((s) => s.rates);
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const currency = user?.currencyCode ?? 'USD';

  // Web has no local copy: until the pull lands, "needs a full month of spending" is not known.
  const known = useExpenseStore(
    (s) => Platform.OS !== 'web' || pullStampForAccount(s.lastPullAt, s.lastPullAccountId, currentAccountId) !== null,
  );

  const data = useMemo(() => {
    if (!known || !currentAccountId || walletSummary.length === 0) return null;
    const liquidBalance = walletSummary.reduce(
      (sum, ws) => sum + convertAmount(ws.currentBalance, ws.currencyCode || currency, currency, rates),
      0,
    );
    const spends = filterConsumption(rawExpenses)
      .filter((e) => !e.isDeleted && !e.isPlanned && !e.isDebt)
      .map((e) => ({
        amount: convertAmount(e.amount, e.currencyCode || currency, currency, rates),
        date: e.date,
      }));
    return computeEmergencyRunway({ liquidBalance, spends, now: new Date() });
  }, [known, rawExpenses, walletSummary, rates, currency, currentAccountId]);

  return { data, currency };
}
