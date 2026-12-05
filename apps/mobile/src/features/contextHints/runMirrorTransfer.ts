import type { MirrorPair, MirrorPairRow } from '@budget/shared-types';
import { softDeleteExpenseInDb } from '../../db/expenseRepository';
import { softDeleteIncomeInDb } from '../../db/incomeRepository';
import { api } from '../../services/api';
import { useAccountStore } from '../../stores/accountStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useWalletStore } from '../../stores/walletStore';
import { showAlert } from '../../utils/alert';
import {
  mirrorEditable,
  mirrorSubject,
  recordMirrorAsTransferDetailed,
  rowMatches,
  rowStillMatchesPair,
  type MirrorCheckedRow,
  type MirrorRowKind,
  type MirrorTransferOutcome,
  type MirrorTransferResult,
  type TransferValues,
} from './mirrorTransfer';
import { invalidateContextHints } from './useContextHints';

type T = (key: string, options?: Record<string, unknown>) => string;

/** A row of the given kind re-read on the server by its PK, under ITS account (`X-Account-Id` pinned). */
async function fetchServerRow(kind: MirrorRowKind, row: MirrorPairRow): Promise<MirrorCheckedRow> {
  if (kind === 'expense') return api.getExpense(row.id, { accountId: row.accountId });
  return api.getIncome(row.id, { accountId: row.accountId });
}

/** The current account's row as the store holds it, if it does. */
function storeRow(kind: MirrorRowKind, row: MirrorPairRow): (MirrorCheckedRow & { id: string }) | null {
  if (kind === 'expense') return useExpenseStore.getState().expenses.find((e) => rowMatches(row, e)) ?? null;
  return useIncomeStore.getState().incomes.find((i) => rowMatches(row, i)) ?? null;
}

/**
 * The OTHER account's row: deleted on the server by its server PK under ITS account
 * (`X-Account-Id` pinned), never the current account's header and never a route param.
 * That account's SQLite copy learns of the delete on its next pull.
 */
async function deleteRemoteRow(kind: MirrorRowKind, row: MirrorPairRow): Promise<void> {
  if (kind === 'expense') await api.deleteExpense(row.id, { accountId: row.accountId });
  else await api.deleteIncome(row.id, { accountId: row.accountId });
}

/**
 * Drops the device copy of a row the server has ALREADY deleted: out of the store, soft-deleted in
 * SQLite as `synced` (so the ABA-749/754 retry never sends a second DELETE, whose 404 would only
 * be noise). A failure here is logged, never surfaced: the server is right, the next pull agrees.
 */
function dropDeviceCopy(kind: MirrorRowKind, localId: string): void {
  const now = new Date();
  if (kind === 'expense') {
    useExpenseStore.setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== localId) }));
    softDeleteExpenseInDb(localId, now, 'synced').catch((e) =>
      console.warn('[mirrorTransfer] could not mark the deleted expense in SQLite:', e),
    );
    return;
  }
  useIncomeStore.setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== localId) }));
  softDeleteIncomeInDb(localId, now, 'synced').catch((e) =>
    console.warn('[mirrorTransfer] could not mark the deleted income in SQLite:', e),
  );
}

/**
 * The CURRENT account's row: the server delete by its PK is AWAITED first — on web there is no
 * SQLite to remember a pending delete in, so a fire-and-forget delete that failed would come back
 * on the next pull after the user was told "done". Only once the server confirmed is the device
 * copy dropped (no second request). `canEdit()` is re-checked and THROWS instead of the stores'
 * silent no-op; any throw is `partial`, with the row left where it was.
 */
async function deleteLocalRow(kind: MirrorRowKind, row: MirrorPairRow): Promise<void> {
  if (!useAccountStore.getState().canEdit()) throw new Error('editing is no longer allowed in this account');
  const local = storeRow(kind, row);
  if (kind === 'expense') await api.deleteExpense(row.id, { accountId: row.accountId });
  else await api.deleteIncome(row.id, { accountId: row.accountId });
  if (local) dropDeviceCopy(kind, local.id);
}

/**
 * H8's action wired to the app: records the transfer, then deletes the two rows, in the order
 * `recordMirrorAsTransferDetailed` pins, and tells the user how it went.
 *
 * - Before anything: the user must still be able to write in the current account (`canEdit()`) and
 *   in both accounts the device knows, the values must still move the pair's money between the
 *   pair's accounts, and both rows are re-read (the current one from the store, else the server;
 *   the other one from the server under its own account) and must still be the paired rows;
 *   otherwise nothing runs and the generic failure is shown.
 * - `done`: the hint is dismissed for this pair, the hints are asked again, the wallet reloads.
 * - `partial`: the same (the pair must never be offered again — a second tap would record a second
 *   transfer), plus an alert naming the account whose entry is still there.
 * - `failed`: an alert; nothing was changed, the hint stays.
 *
 * Never rejects: an unexpected error is `failed` if no transfer was recorded yet, else `partial`.
 */
export async function runMirrorTransfer(pair: MirrorPair, values: TransferValues, t: T): Promise<MirrorTransferOutcome> {
  let transferRecorded = false;
  let result: MirrorTransferResult;
  try {
    const account = useAccountStore.getState();
    const currentAccountId = account.currentAccountId;
    if (!currentAccountId || !account.canEdit() || !mirrorEditable(pair, account.accounts)) {
      result = { outcome: 'failed', remaining: null };
    } else {
      result = await recordMirrorAsTransferDetailed(pair, currentAccountId, values, {
        addTransferAwaited: async (d) => {
          const r = await useWalletStore.getState().addTransferAwaited(d);
          if (r.status === 'saved') transferRecorded = true;
          return r;
        },
        // The current row: the store's copy when it holds one, else the server's.
        checkLocalRow: async (kind, row) =>
          rowStillMatchesPair(pair, row, storeRow(kind, row) ?? (await fetchServerRow(kind, row))),
        checkOtherRow: async (kind, row) => rowStillMatchesPair(pair, row, await fetchServerRow(kind, row)),
        deleteRemoteRow,
        deleteLocalRow,
      });
    }
  } catch (e) {
    console.warn('[mirrorTransfer] unexpected error:', e);
    result = { outcome: transferRecorded ? 'partial' : 'failed', remaining: null };
  }

  if (result.outcome === 'failed') {
    showAlert(t('common.error'), t('contextHints.mirrorFailed'));
    return 'failed';
  }
  try {
    useContextHintStore.getState().dismiss('mirrorTransfer', mirrorSubject(pair));
    invalidateContextHints();
    void useWalletStore
      .getState()
      .loadWallet()
      .catch((e) => console.warn('[mirrorTransfer] wallet reload failed:', e));
  } catch (e) {
    console.warn('[mirrorTransfer] post-action refresh failed:', e);
  }
  if (result.outcome === 'partial') {
    // Unknown remaining row (an unexpected error after the transfer): name the other account,
    // the one this device cannot check.
    const other = pair.expense.accountId === useAccountStore.getState().currentAccountId ? pair.income : pair.expense;
    const account = (result.remaining ?? other).accountName;
    showAlert(t('transfer.title'), t('contextHints.mirrorPartial', { account }));
  }
  return result.outcome;
}
