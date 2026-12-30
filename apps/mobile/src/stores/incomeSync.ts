/**
 * incomeSync.ts — the income delete retry (ABA-754), the income mirror of
 * `syncPendingExpenseDeletes` (ABA-749).
 *
 * `deleteIncome` used to send one fire-and-forget request, so a delete made
 * offline was lost and the next pull brought the income back. The soft-deleted
 * row now stays `pending` in SQLite until the server confirms; a 404 means the
 * server no longer has it, which is the same outcome.
 */
import { Platform } from 'react-native';
import type { Income } from '@budget/shared-types';
import { loadIncomeSyncState, loadPendingIncomeDeleteIds, markIncomeDeleteSynced } from '@/db/incomeRepository';
import { api } from '@/services/api';
import { useAccountStore } from './accountStore';
import { isTransferIncomeId, type RowSyncState } from './pullProtection';
import { isRetriableSyncError } from './syncRetry';
import { dropWebDelete, pendingWebDeletes, settleWebDelete, webDeleteStates } from './webPendingDeletes';

/** The account's sync markers; when they cannot be read, those of the rows already loaded. */
export async function readIncomeSyncState(accountId: string, loaded: Income[], requestedAt?: number): Promise<RowSyncState[]> {
  if (Platform.OS === 'web') return webDeleteStates('income', accountId, requestedAt);
  try {
    return (await loadIncomeSyncState(accountId)).filter((r) => !isTransferIncomeId(r.id));
  } catch (e) {
    console.warn('[incomeSync] sync state unreadable:', e instanceof Error ? e.message : String(e));
    return loaded.map((r) => ({ id: r.id, syncStatus: r.syncStatus, updatedAt: new Date(r.updatedAt).getTime() }));
  }
}

/** Bounded per pass, newest first, as for expenses. */
const PENDING_DELETES_PER_SYNC = 20;

export async function syncPendingIncomeDeletes(): Promise<void> {
  const accountId = useAccountStore.getState().currentAccountId;
  if (!accountId) return;
  const ids =
    Platform.OS === 'web'
      ? pendingWebDeletes('income', accountId).slice(0, PENDING_DELETES_PER_SYNC)
      : await loadPendingIncomeDeleteIds(accountId, PENDING_DELETES_PER_SYNC);
  for (const id of ids) {
    try {
      await api.deleteIncome(id, { accountId });
    } catch (e) {
      if ((e as { status?: unknown } | null)?.status !== 404) {
        if (Platform.OS === 'web' && !isRetriableSyncError(e)) dropWebDelete('income', accountId, id);
        console.warn('[incomeSync] income delete still pending:', e instanceof Error ? e.message : String(e));
        continue;
      }
    }
    settleWebDelete('income', accountId, id);
    await markIncomeDeleteSynced(id).catch(() => undefined);
  }
}
