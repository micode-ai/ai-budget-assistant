import { pickableCategories } from '../categories/categoryArchive';
import { Platform } from 'react-native';
import type { ContextHintsResponse } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useAuthStore } from '../../stores/authStore';
import { useCategoryStore } from '../../stores/categoryStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useHydrationStore } from '../../stores/hydrateTransactions';
import { useIncomeStore } from '../../stores/incomeStore';
import { resolveExcludedAccounts } from '../all-accounts/useAllAccounts';
import { isDemoAccountId } from '../demo/demoAccount';
import { secondAccountFirstQueued, selectContextHints, useContextHintsSession } from './contextHintsLoader';
import { countedAccounts } from './countedAccounts';
import { postSaveDismissed } from './postSaveQueue';
import { likelyOtherAccountHint, mergeAtSaveHint, secondAccountFirstHint, type SavedTx } from './postSaveHints';
import { transactionsReadyFor } from './transactionsReady';

export type { SavedTx } from './postSaveHints';

/** Another live row of this account in the store besides the saved one (by any of its ids). */
function hasOtherLocalRow(
  rows: readonly { id: string; serverId?: string | null; clientId?: string | null; accountId?: string; isDeleted?: boolean }[],
  saved: SavedTx,
): boolean {
  return rows.some(
    (r) =>
      !r.isDeleted &&
      r.accountId === saved.accountId &&
      ![r.id, r.serverId, r.clientId].some((x) => !!x && x === saved.id),
  );
}

/**
 * The session hints answer for the current account as it stands NOW. A save path calls this BEFORE
 * its write and passes the result to `queuePostSaveHints`, so H3/H5 never decide from an answer
 * that arrived while the save was in flight (it could already reflect the user's own write — a
 * pair created by this very expense: the wave-1 H7 lesson). Never throws; `null` = no answer.
 */
export function snapshotHintsAnswer(): ContextHintsResponse | null {
  try {
    return selectContextHints(
      useContextHintsSession.getState().byAccount,
      useAccountStore.getState().currentAccountId,
    );
  } catch {
    return null;
  }
}

/**
 * The one call a save path makes after a SUCCESSFUL save (manual, voice and receipt expense and
 * income forms). Decides H3, then H5, from `before` (the `snapshotHintsAnswer()` taken BEFORE the
 * write) and the stores — and queues at most one item for the landing
 * screen (`usePostSaveHint`). Never fetches, never awaited, never throws: a hint must not be able to
 * break a save.
 */
export function queuePostSaveHints(saved: SavedTx, before: ContextHintsResponse | null): void {
  try {
    if (!saved.accountId || isDemoAccountId(saved.accountId)) return;
    // Only the answer that existed before the write, and only if it was for the saved account. Any
    // answer stored since (a first load landing during the save) is ignored: nothing is queued.
    const answer = before && before.accountId === saved.accountId ? before : null;
    if (!answer) return;
    const hints = useContextHintStore.getState();

    // H15 first: an expense on the wrong account is the costliest thing a save can get wrong, and a
    // second account's first save is exactly when it happens. A write hint (a move); the landing
    // screen hides it for viewers.
    const h15 = likelyOtherAccountHint(saved, answer, useAccountStore.getState().accounts);
    if (h15 && !postSaveDismissed(h15, hints.dismissed)) {
      hints.queuePostSave(h15);
      return;
    }

    // H3 — read-only, so not gated on canEdit. Counted = the all-accounts set, and the saved account
    // must be one of them (an excluded account is not "side by side" there).
    const accounts = useAccountStore.getState().accounts;
    const counted = countedAccounts(accounts, resolveExcludedAccounts(useAuthStore.getState().user?.id, accounts));
    const expenseState = useExpenseStore.getState();
    const incomeState = useIncomeStore.getState();
    const expenses = expenseState.expenses;
    const incomes = incomeState.incomes;
    // The store check below only means something once the stores hold the SAVED account's rows: on
    // web (no SQLite) an account not pulled yet looks empty, and a 600 s-stale answer would then
    // call an old account's save its first. Not ready → no H3.
    const ready = transactionsReadyFor({
      web: Platform.OS === 'web',
      accountId: saved.accountId,
      hydratedAccountId: useHydrationStore.getState().hydratedAccountId,
      expensePullAccountId: expenseState.lastPullAccountId,
      incomePullAccountId: incomeState.lastPullAccountId,
    });
    // The store already holds another transaction of this account (an offline row the server has
    // not seen, or a 600 s-stale cached answer): this save is not the account's first.
    const localOther = hasOtherLocalRow(expenses, saved) || hasOtherLocalRow(incomes, saved);
    const h3 =
      ready && !localOther && counted.includes(saved.accountId)
        ? secondAccountFirstHint(saved, answer, counted.length, secondAccountFirstQueued)
        : null;
    if (h3 && !postSaveDismissed(h3, hints.dismissed)) {
      secondAccountFirstQueued.add(saved.accountId);
      hints.queuePostSave(h3);
      return;
    }

    // H5 — a write hint; the landing screen hides it for viewers. A pair the user already ✕-ed as
    // H4 is not offered again at save time.
    const h5 = mergeAtSaveHint(saved, answer, pickableCategories(useCategoryStore.getState().categories), expenses);
    if (h5 && !postSaveDismissed(h5, hints.dismissed)) {
      hints.queuePostSave(h5);
    }
  } catch (e) {
    console.warn('[contextHints] post-save hint skipped', e);
  }
}
