import { useMemo } from 'react';
import { useExpenseStore } from '@/stores/expenseStore';
import { useMerchantRulesStore } from '@/stores/merchantRulesStore';
import { useAccountStore } from '@/stores/accountStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { filterConsumption } from '@/utils/consumption';
import { merchantKey } from '@/features/analytics/merchantGrouping';
import { useMerchantCaps } from './useMerchantCaps';
import { buildMerchantDetail } from './merchantDetail';

/** Everything the merchant page shows, from the stores already in memory (decrypted, web-safe). */
export function useMerchantDetail(merchantName: string) {
  const rawExpenses = useExpenseStore((s) => s.expenses);
  const rates = useExchangeRateStore((s) => s.rates);
  const displayCurrency = useExchangeRateStore((s) => s.baseCurrency) || 'USD';
  const rules = useMerchantRulesStore((s) => s.rules);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const { caps } = useMerchantCaps(accountId);

  const detail = useMemo(
    () =>
      buildMerchantDetail(
        filterConsumption(rawExpenses),
        merchantName,
        (e) => convertAmount(e.amount, e.currencyCode, displayCurrency, rates),
      ),
    [rawExpenses, merchantName, displayCurrency, rates],
  );

  const key = merchantKey(merchantName);
  const rule = useMemo(() => rules.find((r) => r.merchantNormalized === key) ?? null, [rules, key]);
  const cap = useMemo(() => caps.find((c) => c.merchantNormalized === key) ?? null, [caps, key]);

  return { detail, rule, cap, displayCurrency };
}
