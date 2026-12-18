import { useCallback } from 'react';
import { useExchangeRateStore } from '@/stores/exchangeRateStore';
import { formatHomeEquivalent } from '@/utils/homeEquivalent';

/**
 * Returns `(amount, currency) => "≈ 54.10 PLN" | null` for the account user's home currency,
 * using the latest cached rates (the same map the converted totals use).
 */
export function useHomeEquivalent() {
  const rates = useExchangeRateStore((s) => s.rates);
  const home = useExchangeRateStore((s) => s.baseCurrency);
  return useCallback(
    (amount: number, currency: string | undefined) => formatHomeEquivalent(amount, currency, home, rates),
    [rates, home],
  );
}
