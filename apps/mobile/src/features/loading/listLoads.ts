import { create } from 'zustand';
import type { LoadStatus } from './loadStatus';

/**
 * Which lists have answered, and for which account (ABA-1133). A store whose list a screen may call
 * empty reports here; the screen reads it with `useListLoad`. `loaded` on native means the local read
 * for a list kept in SQLite; on web, and for a list that lives only on the server, the server's answer.
 */
export type ListKey =
  | 'alerts'
  | 'categories'
  | 'familyFeed'
  | 'holdings'
  | 'inboundAddress'
  | 'invitations'
  | 'merchantRules'
  | 'products'
  | 'projects'
  | 'purchaseRequests'
  | 'reports'
  | 'tags'
  | 'wallet'
  | 'walletTransfers';

export interface ListLoad {
  accountId: string;
  loaded: boolean;
  failed: boolean;
}

export const useListLoads = create<Partial<Record<ListKey, ListLoad>>>()(() => ({}));

export function startListLoad(key: ListKey, accountId: string | null): void {
  if (!accountId) return;
  const last = useListLoads.getState()[key];
  // A refresh does not take back what is already known.
  const loaded = last?.accountId === accountId && last.loaded;
  useListLoads.setState({ [key]: { accountId, loaded, failed: false } });
}

/** Ignored when another account's load has started since. */
export function endListLoad(key: ListKey, accountId: string | null, ok: boolean): void {
  const last = useListLoads.getState()[key];
  if (!last || last.accountId !== accountId) return;
  useListLoads.setState({ [key]: { accountId, loaded: last.loaded || ok, failed: !ok } });
}

/** With the lists themselves: on an account switch and on sign-out. */
export function clearListLoads(): void {
  useListLoads.setState({}, true);
}

export function listLoadStatus(load: ListLoad | undefined, accountId: string | null): LoadStatus {
  if (!load || load.accountId !== accountId) return 'loading';
  if (load.loaded) return 'ready';
  return load.failed ? 'failed' : 'loading';
}
