/**
 * Single-expense edits: update, project link, delete, move, stop recurring.
 */
import { generateUUID } from '@budget/shared-utils';
import {
  updateExpenseInDb,
  softDeleteExpenseInDb,
  softDeleteExpenseByServerId,
  markExpenseDeleteSynced,
  moveExpenseAccountInDb,
} from '@/db/expenseRepository';
import { linkExpenseToProject, removeExpenseFromProject } from '@/db/projectRepository';
import * as tripExpenseShareRepository from '@/db/tripExpenseShareRepository';
import { api } from '@/services/api';
import { sendUpdate } from '@/services/encryptedWrite';
import { drainEntityQueue } from './entityQueue';
import { saveExpenseTags, settleRemovedTags } from './expenseTags';
import { forgetUnsentCreate } from './unsentCreates';
import { rememberWebDelete, settleWebDelete } from './webPendingDeletes';
import { useAccountStore } from './accountStore';
import { changedDuringPush } from './pullProtection';
import type { ExpenseState, ExpenseSet, ExpenseGet } from './expenseStore.types';

type Actions = Pick<
  ExpenseState,
  | 'updateExpense'
  | 'setExpenseProject'
  | 'deleteExpense'
  | 'dropServerDeletedExpense'
  | 'moveExpense'
  | 'stopRecurringExpense'
  | 'setRecurringEnd'
>;

export function createExpenseCrudActions(set: ExpenseSet, get: ExpenseGet): Actions {
  return {
    updateExpense: (id, updates) => {
      const before = get().expenses.find((e) => e.id === id);
      const wasSynced = before?.syncStatus === 'synced';
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id
            ? {
                ...e,
                ...updates,
                updatedAt: new Date(),
                // Also a refused row: the correction may be what the server wanted.
                syncStatus: 'pending' as const,
              }
            : e
        ),
      }));

      const updatedExpense = get().expenses.find((e) => e.id === id);
      if (updatedExpense) {
        updateExpenseInDb(
          id,
          updates,
          updatedExpense.updatedAt,
          updatedExpense.syncStatus,
        ).catch((e) =>
          console.error('Failed to update expense in SQLite:', e),
        );

        // Trip expense shares (Group Trip Wallet): only present when the caller
        // is editing a split — a no-op for every other expense update.
        if (updates.shares && updates.shares.length > 0) {
          const shares = updates.shares;
          const shareType = updates.splitType ?? 'equal';
          tripExpenseShareRepository
            .deleteAllSharesForExpense(id)
            .then(() =>
              tripExpenseShareRepository.bulkInsertShares(
                shares.map((s) => ({
                  id: `${id}:${s.userId}`,
                  expenseId: id,
                  userId: s.userId,
                  shareType,
                  shareAmount: s.value,
                  createdAt: new Date().toISOString(),
                })),
              ),
            )
            .catch((e) =>
              console.warn('Failed to persist trip expense shares in SQLite:', e),
            );
        }

        // Tags live in a join table. A tag made a moment ago goes to the server first: it skips
        // a link to a tag it does not have.
        const { tagIds } = updates;
        const tagsSaved = tagIds
          ? saveExpenseTags(id, tagIds, before?.tagIds)
              .catch((e) => console.error('Failed to save expense tags in SQLite:', e))
              .then(() => drainEntityQueue(updatedExpense.accountId))
          : null;
        const push = () =>
          sendUpdate('expense', updates, updatedExpense, updatedExpense.accountId, (body) =>
            api.updateExpense(id, body),
          );

        return (tagsSaved ? tagsSaved.then(push) : push()).then(
          () => {
            if (tagIds && !changedDuringPush(updatedExpense, [updatedExpense], get().expenses)) {
              settleRemovedTags(id).catch(() => {});
            }
            // Only this edit was unsent, and the server has it now. Left pending, the whole row
            // would be sent again later, over anything another device changed meanwhile.
            if (wasSynced && !changedDuringPush(updatedExpense, [updatedExpense], get().expenses)) {
              set((state) => ({
                expenses: state.expenses.map((e) => (e.id === id ? { ...e, syncStatus: 'synced' as const } : e)),
              }));
              updateExpenseInDb(id, {}, new Date(), 'synced').catch(() => {});
            }
            return true;
          },
          (e) => {
            console.warn('Expense update sync deferred (offline?):', e);
            return false;
          },
        );
      }
      return Promise.resolve(false);
    },

    // projectId lives in the project_expenses join table (not an expenses column),
    // so the generic updateExpense can't manage it — and `undefined` would be
    // dropped from the JSON body, making it impossible to clear server-side.
    setExpenseProject: async (expenseId, projectId) => {
      const current = get().expenses.find((e) => e.id === expenseId);
      if (!current) return;
      const oldProjectId = current.projectId || null;
      if (oldProjectId === projectId) return;

      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === expenseId
            ? { ...e, projectId: projectId || undefined, updatedAt: new Date() }
            : e
        ),
      }));

      try {
        if (oldProjectId) await removeExpenseFromProject(oldProjectId, expenseId);
        if (projectId) await linkExpenseToProject(projectId, expenseId, generateUUID);
      } catch (e) {
        console.error('Failed to update project association in SQLite:', e);
      }

      api.updateExpense(expenseId, { projectId }).catch((e) =>
        console.warn('Expense project sync deferred (offline?):', e),
      );
    },

    deleteExpense: (id) => {
      if (!useAccountStore.getState().canEdit()) return;

      set((state) => ({
        expenses: state.expenses.filter((e) => e.id !== id),
      }));

      softDeleteExpenseInDb(id, new Date()).catch((e) =>
        console.error('Failed to soft-delete expense in SQLite:', e),
      );
      const accountId = useAccountStore.getState().currentAccountId;
      rememberWebDelete('expense', accountId, id);
      forgetUnsentCreate(id);

      // Acknowledged → the soft-deleted row is done. Otherwise it stays `pending`
      // and syncPendingExpenses resends it (ABA-749).
      api
        .deleteExpense(id)
        .then(() => {
          settleWebDelete('expense', accountId, id);
          return markExpenseDeleteSynced(id);
        })
        .catch((e) => console.warn('Expense delete sync deferred (offline?):', e));
    },

    dropServerDeletedExpense: async (serverId) => {
      set((state) => ({
        expenses: state.expenses.filter(
          (e) => e.id !== serverId && e.serverId !== serverId && e.clientId !== serverId,
        ),
      }));
      await softDeleteExpenseByServerId(serverId, new Date()).catch((e) =>
        console.warn('[expenseStore] local soft-delete deferred:', e),
      );
    },

    // Move an expense to another account. Server-authoritative (category remap +
    // membership checks live on the server), so this is an ONLINE action: optimistic
    // removal from the current list, rolled back if the server call fails.
    moveExpense: async (id, targetAccountId) => {
      if (!useAccountStore.getState().canEdit()) return;

      const moving = get().expenses.find((e) => e.id === id);
      if (!moving) return;

      // Optimistic: drop from the current account's in-memory list.
      set((state) => ({ expenses: state.expenses.filter((e) => e.id !== id) }));

      try {
        await api.moveExpense(id, targetAccountId);
      } catch (e) {
        // The move needs the server — restore the row so nothing is silently lost.
        set((state) => ({ expenses: [moving, ...state.expenses.filter((x) => x.id !== id)] }));
        throw e;
      }

      // Re-home the local row (server already reassigned accountId + remapped category).
      await moveExpenseAccountInDb(id, targetAccountId).catch((err) =>
        console.warn('[expenseStore] moveExpense: local re-home failed:', err),
      );
    },

    stopRecurringExpense: async (id) => {
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id ? { ...e, isRecurring: false, updatedAt: new Date() } : e
        ),
      }));
      await updateExpenseInDb(id, { isRecurring: false }, new Date(), 'synced');
      await api.stopRecurringExpense(id);
    },

    // Server first: nothing queues this, so a failure must leave the local rows as they were.
    setRecurringEnd: async (id, endsOn) => {
      await api.setRecurringEnd(id, endsOn);
      const target = get().expenses.find((e) => e.id === id);
      if (!target?.recurringId) return;
      const series = get().expenses.filter((e) => e.recurringId === target.recurringId);
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.recurringId === target.recurringId ? { ...e, recurringEndsOn: endsOn } : e,
        ),
      }));
      for (const e of series) {
        await updateExpenseInDb(e.id, { recurringEndsOn: endsOn }, e.updatedAt, e.syncStatus);
      }
    },
  };
}
