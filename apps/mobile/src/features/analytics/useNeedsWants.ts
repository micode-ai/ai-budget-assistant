import { useCallback, useEffect, useState } from 'react';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import type { NeedsWantsResponse } from '@budget/shared-types';

/**
 * Essential vs flexible split from `GET /insights/needs-wants`. `null` while
 * loading, offline, on error, for an encrypted account and when nothing was
 * spent in the window, so the card is then not drawn. No device-side fallback.
 */
export function useNeedsWants(): { data: NeedsWantsResponse; reload: () => void } | null {
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const [state, setState] = useState<{ accountId: string; data: NeedsWantsResponse } | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((v) => v + 1), []);

  useEffect(() => {
    if (!currentAccountId) return;
    let cancelled = false;
    api
      .getNeedsWants(6)
      .then((data) => {
        if (!cancelled) setState({ accountId: currentAccountId, data });
      })
      .catch((err) => {
        console.warn('Needs vs wants unavailable', err);
      });
    return () => {
      cancelled = true;
    };
  }, [currentAccountId, tick]);

  if (!state || state.accountId !== currentAccountId) return null;
  const d = state.data;
  if (d.encryptionRestricted || !d.months?.length) return null;
  if (!d.months.some((m) => m.essential + m.flexible + m.unsorted > 0)) return null;
  return { data: d, reload };
}
