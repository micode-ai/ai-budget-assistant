import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { MerchantGroup } from '../../utils/merchant';
import { getMerchantCounts, suggestMerchantGroups } from '../../utils/merchant';
import { useExpenseStore } from '../../stores/expenseStore';
import { useMerchantSuggestionStore } from '../../stores/merchantSuggestionStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { merchantVariantGroup, merchantVariantHint, merchantVariantsText } from './merchantHints';
import { selectHint } from './selectHint';
import { useHintSilence } from './useHintSilence';

export interface MerchantVariantHintView {
  group: MerchantGroup;
  text: string;
  actionLabel: string;
  /** ✕ — the Merchants-settings dismissal (`merchantSuggestionStore`), not the hint ledger. */
  onDismiss: () => void;
}

/**
 * H6 for the merchant filter: the variant group of a merchant the user picked, unless that brand
 * was dismissed here or in Merchants settings. Decided from the expense store's rows, which belong
 * to the current account. A write hint (the merge renames expenses): silent for viewers, archived
 * trips and the demo account.
 */
export function useMerchantVariantHint(picked: readonly string[]): MerchantVariantHintView | null {
  const { t } = useTranslation();
  const expenses = useExpenseStore((s) => s.expenses);
  const dismissedFp = useMerchantSuggestionStore((s) => s.dismissed);
  const ledger = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  const groups = useMemo(
    () => (picked.length > 0 ? suggestMerchantGroups(getMerchantCounts(expenses)) : []),
    [expenses, picked.length],
  );

  const group = useMemo(() => {
    const candidate = merchantVariantHint(groups, picked, dismissedFp);
    if (!candidate || !selectHint([candidate], ledger, silence)) return null;
    return merchantVariantGroup(groups, picked, dismissedFp);
  }, [groups, picked, dismissedFp, ledger, silence]);

  return useMemo(() => {
    if (!group) return null;
    const fp = group.fingerprint;
    return {
      group,
      text: merchantVariantsText(group, t),
      actionLabel: t('contextHints.merchantVariantsAction'),
      onDismiss: () => useMerchantSuggestionStore.getState().dismiss(fp),
    };
  }, [group, t]);
}
