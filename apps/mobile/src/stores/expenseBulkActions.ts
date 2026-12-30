/**
 * Actions that touch many rows: mark checked, bulk edit, merge, merchant rename / merge.
 */
import type { Expense, SyncStatus, MergeExpensesFieldChoices } from '@budget/shared-types';
import { generateUUID } from '@budget/shared-utils';
import { updateExpenseInDb, softDeleteExpenseInDb, bulkRenameMerchant, bulkMergeMerchants } from '@/db/expenseRepository';
import { insertExpenseTag } from '@/db/tagRepository';
import { addExpenseToProject, setProjectForExpenses } from '@/db/projectRepository';
import { api } from '@/services/api';
import { acknowledgeBulk, soleUnsentEdits } from './bulkAcknowledge';
import { useAccountStore } from './accountStore';
import { chunkAssignIds } from '@/features/projects/bulkAssignProject';
import type { ExpenseState, ExpenseSet, ExpenseGet } from './expenseStore.types';

type Actions = Pick<
  ExpenseState,
  | 'markCleared'
  | 'bulkUpdateExpenses'
  | 'assignExpensesToProject'
  | 'mergeExpenses'
  | 'renameMerchant'
  | 'mergeMerchants'
>;

export function createExpenseBulkActions(set: ExpenseSet, get: ExpenseGet): Actions {
  const markSent = (ids: string[], editedAt: Date) => {
    const sent = acknowledgeBulk(get().expenses, ids, editedAt);
    if (sent.size === 0) return;
    set((state) => ({
      expenses: state.expenses.map((e) => (sent.has(e.id) ? { ...e, syncStatus: 'synced' as SyncStatus } : e)),
    }));
    for (const id of sent) {
      updateExpenseInDb(id, {}, new Date(), 'synced').catch((e) =>
        console.warn('Could not mark a bulk-edited expense as sent:', e),
      );
    }
  };

  return {
    markCleared: (ids) => {
      const idSet = new Set(ids);
      const now = new Date();
      const sole = soleUnsentEdits(get().expenses, ids);
      set((state) => ({
        expenses: state.expenses.map((e) =>
          idSet.has(e.id)
            ? { ...e, isCleared: true, updatedAt: now, syncStatus: e.syncStatus === 'synced' ? 'pending' : e.syncStatus }
            : e,
        ),
      }));
      for (const e of get().expenses) {
        if (!idSet.has(e.id)) continue;
        updateExpenseInDb(e.id, { isCleared: true }, now, e.syncStatus).catch((err) =>
          console.warn('Failed to persist cleared mark in SQLite:', err),
        );
      }
      return api.markExpensesCleared(ids).then(
        (result) => {
          // It counts only the rows it changed, so one already ticked on the server keeps the group queued.
          if (result?.updated === ids.length) markSent(sole, now);
          return true;
        },
        (e) => {
          console.warn('Cleared-through sync deferred (offline?):', e);
          return false;
        },
      );
    },

    bulkUpdateExpenses: async (ids, patch, options) => {
      const { expenses } = get();
      const now = new Date();
      const sole = patch.isDeleted ? [] : soleUnsentEdits(expenses, ids);

      set({
        expenses: expenses
          .map((e) => {
            if (!ids.includes(e.id)) return e;
            if (patch.isDeleted) return { ...e, isDeleted: true, updatedAt: now };
            return {
              ...e,
              ...(patch.categoryId !== undefined ? { categoryId: patch.categoryId ?? undefined } : {}),
              ...(patch.tagIds !== undefined
                ? { tagIds: [...new Set([...(e.tagIds ?? []), ...patch.tagIds])] }
                : {}),
              updatedAt: now,
              syncStatus: 'pending' as SyncStatus,
            };
          })
          .filter((e) => !e.isDeleted),
      });

      const accountId = useAccountStore.getState().currentAccountId;
      if (!accountId) return;

      for (const id of ids) {
        if (patch.isDeleted) {
          await softDeleteExpenseInDb(id, now);
        } else {
          const updates: Parameters<typeof updateExpenseInDb>[1] = {};
          // `null` clears the category: passed through as is, `Expense` just does not type it.
          if (patch.categoryId !== undefined) updates.categoryId = patch.categoryId as string | undefined;
          // Also for tags alone: unmarked, the next pull would drop a tag the server never got.
          await updateExpenseInDb(id, updates, now, 'pending');
          if (patch.tagIds && patch.tagIds.length > 0) {
            for (const tagId of patch.tagIds) {
              try {
                await insertExpenseTag({
                  id: generateUUID(),
                  expenseId: id,
                  tagId,
                  createdAt: now,
                  updatedAt: now,
                  isDeleted: false,
                  syncVersion: 0,
                });
              } catch { /* already linked */ }
            }
          }
        }
      }

      // Default: fire-and-forget, same as every other optimistic write in this
      // store — existing callers (e.g. useExpenseMultiSelect) keep exactly this
      // behavior. `awaitServer` is opt-in for a caller (the categorize review)
      // that needs to know a server failure happened before it tells the user
      // "done" — on web there is no SQLite to fall back on, so a lost write is
      // otherwise invisible until the next reload.
      if (options?.awaitServer) {
        const result = await api.bulkUpdateExpenses({ ids, ...patch });
        if (result?.complete && result.updated === ids.length) markSent(sole, now);
      } else {
        api.bulkUpdateExpenses({ ids, ...patch }).then((result) => {
          if (result?.complete && result.updated === ids.length) markSent(sole, now);
        }).catch((e: unknown) =>
          console.warn('[expenseStore] bulkUpdate server error:', (e as { message?: string } | null)?.message || e)
        );
      }
    },

    // Server first, unlike the other bulk edits: a queued retry of the row cannot
    // say "no longer in a project", so a failed request must change nothing here.
    assignExpensesToProject: async (ids, projectId) => {
      for (const chunk of chunkAssignIds(ids)) {
        const chosen = new Set(chunk);
        const serverIds = get()
          .expenses.filter((e) => chosen.has(e.id))
          .map((e) => e.serverId ?? e.id);
        if (serverIds.length === 0) continue;
        await api.bulkUpdateExpenses({ ids: serverIds, projectId });

        const now = new Date();
        set((state) => ({
          expenses: state.expenses.map((e) =>
            chosen.has(e.id) ? { ...e, projectId: projectId ?? undefined, updatedAt: now } : e,
          ),
        }));
        try {
          await setProjectForExpenses(chunk, projectId, generateUUID);
        } catch (e) {
          console.warn('[expenseStore] project links not saved locally:', e);
        }
      }
    },

    mergeExpenses: async (keepId, mergeId, fieldChoices) => {
      const { expenses } = get();
      const now = new Date();

      // Resolve survivor and merged row by local id (may be a clientId or localId)
      const survivor = expenses.find(
        (e) => !e.isDeleted && (e.id === keepId || e.localId === keepId || e.clientId === keepId),
      );
      const merged = expenses.find(
        (e) => !e.isDeleted && (e.id === mergeId || e.localId === mergeId || e.clientId === mergeId),
      );

      if (!survivor || !merged || survivor.id === merged.id) return;

      // --- Optimistic in-memory update ---
      // Apply gap-fill: copy fields from merged into survivor where survivor is blank
      // (or where fieldChoices[field] === true forces a copy).
      const shouldCopy = (field: keyof MergeExpensesFieldChoices, survivorVal: unknown, mergedVal: unknown): boolean => {
        if (fieldChoices && fieldChoices[field] === true) return true;
        return !survivorVal && !!mergedVal;
      };

      const carriedFields: Partial<Expense> = {};
      if (shouldCopy('merchant', survivor.merchant, merged.merchant)) {
        carriedFields.merchant = merged.merchant;
      }
      if (shouldCopy('notes', survivor.notes, merged.notes)) {
        carriedFields.notes = merged.notes;
      }
      if (shouldCopy('categoryId', survivor.categoryId, merged.categoryId)) {
        carriedFields.categoryId = merged.categoryId;
      }
      if (shouldCopy('projectId', survivor.projectId, merged.projectId)) {
        carriedFields.projectId = merged.projectId;
      }

      // Union tag ids
      const survivorTags = survivor.tagIds ?? [];
      const mergedTags = (merged.tagIds ?? []).filter((t) => !survivorTags.includes(t));
      const unifiedTags = [...survivorTags, ...mergedTags];

      set((state) => ({
        expenses: state.expenses
          .map((e) => {
            if (e.id === survivor.id) {
              return {
                ...e,
                ...carriedFields,
                tagIds: unifiedTags,
                updatedAt: now,
                syncStatus: 'pending' as SyncStatus,
              };
            }
            if (e.id === merged.id) {
              return { ...e, isDeleted: true, updatedAt: now };
            }
            return e;
          })
          .filter((e) => !e.isDeleted),
      }));

      // --- SQLite persist ---
      try {
        await softDeleteExpenseInDb(merged.id, now);
      } catch (e) {
        console.error('[expenseStore] mergeExpenses: failed to soft-delete merged in SQLite:', e);
      }

      try {
        const dbUpdates: Record<string, unknown> = { ...carriedFields };
        if (Object.keys(dbUpdates).length > 0) {
          await updateExpenseInDb(survivor.id, dbUpdates, now, 'pending');
        }
        // Persist merged tag links
        for (const tagId of mergedTags) {
          try {
            await insertExpenseTag({
              id: generateUUID(),
              expenseId: survivor.id,
              tagId,
              createdAt: now,
              updatedAt: now,
              isDeleted: false,
              syncVersion: 0,
            });
          } catch { /* already linked */ }
        }
        // Persist project carry-over (join table, not a column)
        if (carriedFields.projectId && !survivor.projectId) {
          try {
            await addExpenseToProject({
              id: generateUUID(),
              projectId: carriedFields.projectId,
              expenseId: survivor.id,
              createdAt: now,
              updatedAt: now,
              isDeleted: false,
              syncVersion: 0,
            });
          } catch (e) {
            console.error('[expenseStore] mergeExpenses: failed to carry project in SQLite:', e);
          }
        }
      } catch (e) {
        console.error('[expenseStore] mergeExpenses: failed to update survivor in SQLite:', e);
      }

      // --- Server fire-and-forget (offline-safe: failures are console.warn, rows stay pending) ---
      api.mergeExpenses({ keepId, mergeId, fieldChoices }).catch((e: unknown) =>
        console.warn('[expenseStore] mergeExpenses: server error (offline?):', e),
      );

      // Re-encrypt E2EE fields (merchant, notes) on the modified survivor
      get().syncPendingExpenses().catch((e: unknown) =>
        console.warn('[expenseStore] mergeExpenses: syncPendingExpenses deferred (offline?):', e),
      );
    },

    renameMerchant: async (from, to) => {
      if (to === from) return 0;
      const accountId = useAccountStore.getState().currentAccountId || '';
      const affected = get().expenses.filter((e) => !e.isDeleted && e.merchant === from);
      if (affected.length === 0) return 0;
      const now = new Date();
      set((state) => ({
        expenses: state.expenses.map((e) =>
          !e.isDeleted && e.merchant === from
            ? { ...e, merchant: to || undefined, updatedAt: now, syncStatus: 'pending' as SyncStatus }
            : e
        ),
      }));
      try {
        await bulkRenameMerchant(accountId, from, to);
      } catch (e) {
        console.error('Failed to bulk-rename merchant in SQLite:', e);
      }
      get().syncPendingExpenses().catch((e) =>
        console.warn('Merchant rename sync deferred (offline?):', e),
      );
      return affected.length;
    },

    mergeMerchants: async (sources, target) => {
      const trimmed = target.trim();
      if (!trimmed || sources.length === 0) return 0;
      const sourceSet = new Set(sources);
      const accountId = useAccountStore.getState().currentAccountId || '';
      const matches = (e: Expense) =>
        !e.isDeleted && e.merchant != null && sourceSet.has(e.merchant) && e.merchant !== trimmed;
      const affected = get().expenses.filter(matches);
      if (affected.length === 0) return 0;
      const now = new Date();
      set((state) => ({
        expenses: state.expenses.map((e) =>
          matches(e)
            ? { ...e, merchant: trimmed, updatedAt: now, syncStatus: 'pending' as SyncStatus }
            : e,
        ),
      }));
      try {
        await bulkMergeMerchants(accountId, sources, trimmed);
      } catch (e) {
        console.error('Failed to bulk-merge merchants in SQLite:', e);
      }
      get().syncPendingExpenses().catch((e) =>
        console.warn('Merchant merge sync deferred (offline?):', e),
      );
      return affected.length;
    },
  };
}
