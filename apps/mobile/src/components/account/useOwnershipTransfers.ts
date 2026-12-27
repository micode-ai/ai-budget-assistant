import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { OwnershipTransferSummary } from '@budget/shared-types';
import { api } from '@/services/api';

/** Open handover offers that involve me; server-only, reloaded whenever the screen gets focus. */
export function useOwnershipTransfers() {
  const [transfers, setTransfers] = useState<OwnershipTransferSummary[]>([]);

  const reload = useCallback(async () => {
    try {
      setTransfers(await api.getOwnershipTransfers());
    } catch (e) {
      // Offline, or a server without the route: keep what is shown.
      console.warn('Failed to load ownership offers:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { transfers, reload };
}
