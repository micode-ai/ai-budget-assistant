import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { SavedViewSnapshot, ScreenFilterState } from '../expenses/savedViews';
import { captureView } from '../expenses/savedViews';
import { useAccountStore } from '../../stores/accountStore';
import { useAuthStore } from '../../stores/authStore';
import { readHintMemory, writeHintMemory } from '../../stores/contextHintStore';
import {
  isSaveableFilter,
  lastFilterKey,
  nextFilterMemory,
  parseLastFilter,
  savedFilterSubject,
  type FilterMemory,
} from './savedFilterHint';

/** The visit memory H14 is decided from (`savedFilterHint`). */
export interface SavedFilterVisit {
  /** The last filter applied on an earlier visit of this account; `null` = none recorded. */
  previousVisit: SavedViewSnapshot | null;
  /** The filter changed during THIS visit (a filter merely kept from the last visit is not). */
  changedThisVisit: boolean;
}

const NO_VISIT: SavedFilterVisit = { previousVisit: null, changedThisVisit: false };

/**
 * H14's per-account filter memory for the transactions screen (phone and desktop each call it with
 * their own filter state). On focus — and on an account switch while focused — it reads
 * `lastFilter:{userId}:{accountId}` (MMKV `context-hints`, cleared on sign-out) into
 * `previousVisit` and starts the visit unchanged. Every later change of the snapshot marks the
 * visit changed and, when the filter is worth saving, records it as the last applied filter.
 */
export function useSavedFilterHint(state: ScreenFilterState): SavedFilterVisit {
  const userId = useAuthStore((s) => s.user?.id);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const scope = lastFilterKey(userId, accountId);
  const key = savedFilterSubject(state);
  const keyRef = useRef(key);
  keyRef.current = key;
  const stateRef = useRef(state);
  stateRef.current = state;
  const memRef = useRef<FilterMemory | null>(null);
  const [visit, setVisit] = useState<SavedFilterVisit & { scope: string | null }>({ ...NO_VISIT, scope: null });

  useFocusEffect(
    useCallback(() => {
      const previousVisit = scope ? parseLastFilter(readHintMemory(scope)) : null;
      memRef.current = { scope, previousVisit, changedThisVisit: false, baseline: keyRef.current };
      setVisit({ previousVisit, changedThisVisit: false, scope });
      return () => {
        // Changes made while the screen is not focused belong to no visit.
        memRef.current = null;
      };
    }, [scope]),
  );

  useEffect(() => {
    const m = memRef.current;
    if (!m || m.scope !== scope) return;
    const next = nextFilterMemory(m, key);
    if (next === m) return;
    memRef.current = next;
    if (!m.changedThisVisit) setVisit({ previousVisit: next.previousVisit, changedThisVisit: true, scope });
    const snapshot = captureView(stateRef.current);
    if (scope && isSaveableFilter(snapshot)) writeHintMemory(scope, JSON.stringify(snapshot));
  }, [key, scope]);

  // The render right after an account switch still holds the old account's visit: report none.
  if (!scope || visit.scope !== scope) return NO_VISIT;
  return visit;
}
