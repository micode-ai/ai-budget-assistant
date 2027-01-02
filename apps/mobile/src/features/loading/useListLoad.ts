import { useEffect } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { listLoadStatus, useListLoads, type ListKey } from './listLoads';
import type { LoadStatus } from './loadStatus';

/** May this screen call the list empty? Also loads it when nobody has for the current account. */
export function useListLoad(key: ListKey, load: () => unknown): LoadStatus {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const entry = useListLoads((s) => s[key]);
  const asked = entry !== undefined && entry.accountId === accountId;

  useEffect(() => {
    // Read again: the screen's own effect may have started the load a moment ago.
    if (accountId && useListLoads.getState()[key]?.accountId !== accountId) void load();
    // `load` is left out: an inline function would ask again on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, accountId, asked]);

  return listLoadStatus(entry, accountId);
}
