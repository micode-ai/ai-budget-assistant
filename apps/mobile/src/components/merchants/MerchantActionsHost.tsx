import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import type { MerchantCategoryRule, MerchantRuleReapplyPreview } from '@budget/shared-types';
import { useExpenseStore } from '@/stores/expenseStore';
import { getMerchantCounts } from '@/utils/merchant';
import { useMerchantMerge } from '@/hooks/useMerchantMerge';
import { useMerchantRuleReapply } from '@/hooks/useMerchantRuleReapply';
import { MergeMerchantsModal } from '@/components/settings/merchants/MergeMerchantsModal';
import { ReapplyMerchantRuleModal } from '@/components/settings/merchants/ReapplyMerchantRuleModal';

export interface MerchantActionsHandle {
  /** The merge sheet, prefilled with a variant group (H6). */
  openMerge: (members: string[], canonical: string) => void;
  /** The re-apply sheet for a rule — asks the server for its preview first. */
  openReapply: (rule: MerchantCategoryRule) => void;
  /** The re-apply sheet on a preview the caller already holds (H7), no second request. */
  openReapplyPreview: (preview: MerchantRuleReapplyPreview) => void;
}

interface Props {
  /** After a merge succeeded: the names folded away and the name they now share. */
  onMerged?: (sources: string[], target: string) => void;
  /** After a re-apply succeeded, with the rule it ran. */
  onReapplied?: (ruleId: string) => void;
}

const NO_SELECTION: Set<string> = new Set();

/**
 * The merchant merge and rule re-apply confirm sheets, mountable outside Merchants settings (the
 * transactions filter, the desktop facet rail, the expense detail). Same hooks and same modals as
 * `MerchantsSettings`, which keeps its own instance unchanged. Mount it once per surface and open
 * it through the ref; it renders nothing until opened.
 */
export const MerchantActionsHost = forwardRef<MerchantActionsHandle, Props>(function MerchantActionsHost(
  { onMerged, onReapplied },
  ref,
) {
  const expenses = useExpenseStore((s) => s.expenses);
  const countByMerchant = useMemo(
    () => new Map(getMerchantCounts(expenses).map((m) => [m.merchant, m.count])),
    [expenses],
  );

  // `useMerchantMerge` calls `exitSelect` only on its success path, while the sheet's last
  // rendered sources and name are still the ones it merged — so that is where `onMerged` fires.
  const lastMerge = useRef<{ sources: string[] | null; name: string }>({ sources: null, name: '' });
  const onMergedRef = useRef(onMerged);
  onMergedRef.current = onMerged;
  const exitSelect = useCallback(() => {
    const { sources, name } = lastMerge.current;
    if (sources && name.trim()) onMergedRef.current?.(sources, name.trim());
  }, []);

  const merge = useMerchantMerge({ selected: NO_SELECTION, exitSelect, countByMerchant });
  lastMerge.current = { sources: merge.mergeSources, name: merge.mergeName };
  const reapply = useMerchantRuleReapply();
  const { openMergeFromSuggestion } = merge;
  const { handleReapply, openWithPreview, handleConfirmReapply } = reapply;
  const reapplyRuleId = reapply.preview?.ruleId ?? null;
  const confirmReapply = useCallback(() => {
    // Never rejects: `false` means it failed (already warned), so the hint is not marked done.
    void handleConfirmReapply().then((ok) => {
      if (ok && reapplyRuleId) onReapplied?.(reapplyRuleId);
    });
  }, [handleConfirmReapply, reapplyRuleId, onReapplied]);

  const openReapply = useCallback(
    (rule: MerchantCategoryRule) => {
      handleReapply(rule).catch((e) => console.warn('Merchant rule preview failed (offline?):', e));
    },
    [handleReapply],
  );

  useImperativeHandle(
    ref,
    () => ({ openMerge: openMergeFromSuggestion, openReapply, openReapplyPreview: openWithPreview }),
    [openMergeFromSuggestion, openReapply, openWithPreview],
  );

  return (
    <>
      <MergeMerchantsModal
        mergeSources={merge.mergeSources}
        mergeName={merge.mergeName}
        onChangeName={merge.setMergeName}
        expenseCount={merge.mergeExpenseCount}
        saving={merge.saving}
        onClose={merge.closeMerge}
        onConfirm={merge.handleConfirmMerge}
      />
      <ReapplyMerchantRuleModal
        preview={reapply.preview}
        selected={reapply.selected}
        selectedCount={reapply.selectedCount}
        saving={reapply.saving}
        onToggleGroup={reapply.toggleGroup}
        onClose={reapply.closeReapply}
        onConfirm={confirmReapply}
      />
    </>
  );
});
