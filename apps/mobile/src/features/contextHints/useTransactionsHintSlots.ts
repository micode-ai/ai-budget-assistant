import { useCallback, useState, type ReactNode } from 'react';
import type { ScreenFilterState } from '@/features/expenses/savedViews';
import { pickScreenSlot, TRANSACTIONS_SLOT_ORDER } from './pickScreenSlot';
import { useSavedFilterHint } from './useSavedFilterHint';

/**
 * One hint per screen on desktop transactions: the post-save top slot ranks
 * above H14 under the saved-view chips, which ranks above H6 in the facet rail
 * (`TRANSACTIONS_SLOT_ORDER`).
 */
export function useTransactionsHintSlots(savedViewState: ScreenFilterState) {
  const [topHintShown, setTopHintShown] = useState(false);
  const onTopHintShown = useCallback((shown: boolean) => setTopHintShown(shown), []);
  const filterVisit = useSavedFilterHint(savedViewState);
  const [savedViewsHintShown, setSavedViewsHintShown] = useState(false);
  const onSavedViewsHintShown = useCallback((shown: boolean) => setSavedViewsHintShown(shown), []);
  const [savedViewsHintNode, setSavedViewsHintNode] = useState<ReactNode | null>(null);
  const onSavedViewsHintNode = useCallback((n: ReactNode | null) => setSavedViewsHintNode(n), []);
  const slot = pickScreenSlot(TRANSACTIONS_SLOT_ORDER, {
    transactionsTop: topHintShown,
    savedViews: savedViewsHintShown,
    merchantFilter: true,
  });

  return {
    onTopHintShown,
    filterVisit,
    onSavedViewsHintShown,
    onSavedViewsHintNode,
    savedViewsHintNode,
    savedViewsHintSuppressed: slot !== 'savedViews',
    merchantHintSuppressed: slot !== 'merchantFilter',
  };
}
