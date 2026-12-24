/**
 * Receipt line items, including a hand edit moving the expense total (ABA-886).
 */
import type { Expense, ExpenseItem, SyncStatus } from '@budget/shared-types';
import { generateUUID } from '@budget/shared-utils';
import { updateExpenseInDb } from '@/db/expenseRepository';
import {
  loadItemsByExpenseId,
  replaceItemsForExpense,
  insertExpenseItem,
  updateExpenseItemInDb,
  softDeleteExpenseItemInDb,
  deduplicateItemsByExpenseId,
  adoptServerItemId,
} from '@/db/expenseItemRepository';
import { api } from '@/services/api';
import { isMirrorOwnedRow } from '@/features/groups/groupBudgetMirror';
import { lineDiscountOf, receiptAfterLineEdit } from '@/features/expenses/itemDiscount';
import { useChildStore } from './childStore';
import type { ExpenseState, ExpenseSet, ExpenseGet } from './expenseStore.types';

/** The line-edit body `PATCH .../items/:itemId` accepts. */
type ItemPatch = Parameters<typeof api.updateExpenseItem>[2];

type Actions = Pick<
  ExpenseState,
  | 'loadExpenseItems'
  | 'addExpenseItem'
  | 'updateExpenseItem'
  | 'deleteExpenseItem'
>;

export function createExpenseItemActions(set: ExpenseSet, get: ExpenseGet): Actions {
  return {
    loadExpenseItems: async (expenseId: string) => {
      try {
        await deduplicateItemsByExpenseId(expenseId);

        let items = await loadItemsByExpenseId(expenseId);

        // Refetch whenever ANY line is still pending, not only when there are
        // none at all. A pending line carries a client-generated id, and the
        // server rejects that id in `itemIds` ("Item <id> does not belong to
        // this expense"), which is exactly why `deriveSplitMode` refuses
        // item-level splitting until every line is synced. Gating this on an
        // EMPTY table meant a receipt scanned on this device — which writes its
        // lines locally first — could never reach that state, so splitting by
        // item was unreachable on the device that scanned the receipt.
        const needsServerIds = items.length === 0 || items.some((i) => i.syncStatus !== 'synced');

        if (needsServerIds) {
          try {
            const serverItems = await api.getExpenseItems(expenseId);
            if (serverItems && serverItems.length > 0) {
              const now = new Date();
              // Child costs: the server's line child (a server PK) as a local child id.
              // `undefined` = unknown here; replaceItemsForExpense then keeps the local value.
              const serverChildIds = [
                ...new Set(serverItems.map((si) => si.childId).filter((v): v is string => typeof v === 'string')),
              ];
              let childIdMap = new Map<string, string>();
              if (serverChildIds.length > 0) {
                try {
                  childIdMap = await useChildStore.getState().resolveServerChildIds(serverChildIds);
                } catch (e) {
                  console.warn('Line child ids not mapped:', e instanceof Error ? e.message : String(e));
                }
              }
              const localChildId = (si: ExpenseItem): string | null | undefined =>
                si.childId === undefined ? undefined : si.childId === null ? null : childIdMap.get(si.childId);
              items = serverItems.map((si, index) => ({
                id: si.id,
                localId: si.id,
                expenseId,
                description: si.description,
                canonicalName: si.canonicalName ?? undefined,
                quantity: si.quantity ?? 1,
                unitPrice: Number(si.unitPrice ?? 0),
                totalPrice: Number(si.totalPrice ?? 0),
                sortOrder: si.sortOrder ?? index,
                // Child costs: the line's own discount and category, as the server holds them.
                lineDiscount: si.lineDiscount != null ? Number(si.lineDiscount) : null,
                categoryId: si.categoryId ?? null,
                isDeleted: si.isDeleted || false,
                syncStatus: 'synced' as SyncStatus,
                syncVersion: si.syncVersion ?? 0,
                createdAt: si.createdAt ? new Date(si.createdAt) : now,
                updatedAt: si.updatedAt ? new Date(si.updatedAt) : now,
                childId: localChildId(si),
              }));
              // Replace, never merge: the local rows hold different (client)
              // ids, and `deduplicateItemsByExpenseId` keeps the row created
              // FIRST — the local one — so upserting the server rows beside
              // them would keep the unusable id and leave the receipt
              // unsplittable anyway.
              await replaceItemsForExpense(expenseId, items);
              // Native: read back so memory carries what the replace kept (a queued
              // local line child). Web has no SQLite and keeps the mapped server rows.
              const reread = await loadItemsByExpenseId(expenseId);
              if (reread.length > 0) items = reread;
            }
          } catch {
            // Offline, or the expense hasn't reached the server yet — the create
            // is fire-and-forget, so a just-scanned receipt 404s for a moment.
            // On web there is no SQLite fallback, so overwriting with [] would
            // drop the items `addExpense` just put in memory.
            const cached = get().expenseItems[expenseId];
            if (cached && cached.length > 0) return cached;
          }
        }

        set((state) => ({
          expenseItems: { ...state.expenseItems, [expenseId]: items },
        }));
        return items;
      } catch (e) {
        console.error('Failed to load expense items:', e);
        return [];
      }
    },

    addExpenseItem: (expenseId: string, itemData, opts) => {
      const id = generateUUID();
      const now = new Date();
      const expenseAmount = opts?.adjustAmount
        ? moveExpenseForLineEdit(set, get, expenseId, null, null, itemData)
        : undefined;

      const newItem: ExpenseItem = {
        ...itemData,
        id,
        localId: id,
        expenseId,
        createdAt: now,
        updatedAt: now,
        isDeleted: false,
        syncStatus: 'pending' as SyncStatus,
        syncVersion: 0,
      };

      set((state) => {
        const currentItems = state.expenseItems[expenseId] || [];
        return {
          expenseItems: { ...state.expenseItems, [expenseId]: [...currentItems, newItem] },
        };
      });

      const inserted = insertExpenseItem(newItem).catch((e) =>
        console.error('Failed to insert expense item:', e),
      );

      // Same reasoning as the edit above: a hand-added line kept a
      // client-generated id, so it could never be assigned to anyone in a
      // split. Adopt the id the server gives it — in SQLite too, marked
      // server-known, so a child attribution queued on this line is sent by
      // the next drain instead of waiting for a cold-start backfill.
      api
        .createExpenseItem(expenseId, {
          description: itemData.description,
          quantity: itemData.quantity,
          unitPrice: itemData.unitPrice,
          totalPrice: itemData.totalPrice,
          ...(lineDiscountOf(itemData) != null ? { lineDiscount: lineDiscountOf(itemData)! } : {}),
          sortOrder: itemData.sortOrder,
          expenseAmount,
        })
        .then(async (created) => {
          const serverId = created?.id;
          if (!serverId) return;
          await inserted;
          await adoptServerItemId(expenseId, id, String(serverId));
          if (serverId === id) return;
          set((state) => ({
            expenseItems: {
              ...state.expenseItems,
              [expenseId]: (state.expenseItems[expenseId] ?? []).map((it) =>
                it.id === id
                  ? { ...it, id: serverId, localId: serverId, syncStatus: 'synced' as SyncStatus }
                  : it,
              ),
            },
          }));
        })
        .catch((e) => {
          console.warn('New expense item not pushed:', e);
          if (expenseAmount !== undefined) queueExpenseTotalPush(set, get, expenseId);
        });

      return newItem;
    },

    updateExpenseItem: (expenseId: string, itemId: string, updates: Partial<ExpenseItem>, opts) => {
      const now = new Date();
      const before = (get().expenseItems[expenseId] ?? []).find((item) => item.id === itemId);
      const expenseAmount =
        opts?.adjustAmount && before && (updates.totalPrice !== undefined || updates.lineDiscount !== undefined)
          ? moveExpenseForLineEdit(set, get, expenseId, itemId, before, { ...before, ...updates })
          : undefined;
      set((state) => {
        const currentItems = state.expenseItems[expenseId] || [];
        return {
          expenseItems: {
            ...state.expenseItems,
            [expenseId]: currentItems.map((item) =>
              item.id === itemId
                ? { ...item, ...updates, updatedAt: now, syncStatus: 'pending' as SyncStatus }
                : item
            ),
          },
        };
      });

      // Push the edit. It used to be local-only, which was survivable while
      // nothing ever re-read the server's copy — but now that a pending line
      // triggers a refetch, an unpushed edit would be silently reverted on the
      // next load. api.updateExpenseItem and PATCH /expenses/:id/items/:itemId
      // both already existed; nothing called them.
      api
        .updateExpenseItem(expenseId, itemId, { ...(updates as ItemPatch), expenseAmount })
        .catch((e) => {
          console.warn('Expense item edit not pushed:', e);
          if (expenseAmount !== undefined) queueExpenseTotalPush(set, get, expenseId);
        });

      updateExpenseItemInDb(itemId, updates, now, 'pending').catch((e) =>
        console.error('Failed to update expense item:', e),
      );
    },

    deleteExpenseItem: (expenseId: string, itemId: string, opts) => {
      const now = new Date();
      const before = (get().expenseItems[expenseId] ?? []).find((item) => item.id === itemId);
      const expenseAmount =
        opts?.adjustAmount && before
          ? moveExpenseForLineEdit(set, get, expenseId, itemId, before, null)
          : undefined;
      set((state) => {
        const currentItems = state.expenseItems[expenseId] || [];
        return {
          expenseItems: {
            ...state.expenseItems,
            [expenseId]: currentItems.filter((item) => item.id !== itemId),
          },
        };
      });

      softDeleteExpenseItemInDb(itemId, now).catch((e) =>
        console.error('Failed to delete expense item:', e),
      );

      api.deleteExpenseItem(expenseId, itemId, expenseAmount).catch((e) => {
        console.warn('Expense item delete sync deferred (offline?):', e);
        if (expenseAmount !== undefined) queueExpenseTotalPush(set, get, expenseId);
      });
    },
  };
}

// ── ABA-886: a hand-edited receipt line moves the expense total ─────────────────

function findExpenseRow(get: ExpenseGet, expenseId: string): Expense | undefined {
  // Same id matching as the detail route: items are keyed by whichever id it was opened with.
  return get().expenses.find(
      (e) => e.id === expenseId || e.serverId === expenseId || e.clientId === expenseId || e.localId === expenseId,
    );
}

/**
 * Applies the line's delta to the local total and returns the new total for the
 * item request, or `undefined` when it does not move (a budget-mirror row's
 * amount follows its group; the server skips it too). The expense keeps its sync
 * status: the server writes the amount itself, together with the line.
 */
function moveExpenseForLineEdit(
  set: ExpenseSet,
  get: ExpenseGet,
  expenseId: string,
  itemId: string | null,
  before: { totalPrice: number; lineDiscount?: number | null } | null,
  after: { totalPrice: number; lineDiscount?: number | null } | null,
): number | undefined {
  const row = findExpenseRow(get, expenseId);
  if (!row || isMirrorOwnedRow(row)) return undefined;
  const others = (get().expenseItems[expenseId] ?? []).filter(
    (i) => !i.isDeleted && i.id !== itemId,
  );
  const otherLineDiscounts = others.reduce((sum, i) => sum + (lineDiscountOf(i) ?? 0), 0);
  const current = Number(row.amount);
  const currentDiscount = Number(row.discountAmount) || 0;
  const next = receiptAfterLineEdit({ amount: current, receiptDiscount: currentDiscount, before, after, otherLineDiscounts });
  const discountAmount = next.receiptDiscount ?? 0;
  const amountChanged = next.amount !== current;
  if (!amountChanged && discountAmount === currentDiscount) return undefined;
  const updatedAt = new Date();
  const updates = { amount: next.amount, discountAmount };
  set((state) => ({
    expenses: state.expenses.map((e) => (e.id === row.id ? { ...e, ...updates, updatedAt } : e)),
  }));
  updateExpenseInDb(row.id, updates, updatedAt, row.syncStatus).catch((e) =>
    console.warn('Failed to save the moved expense total in SQLite:', e),
  );
  return amountChanged ? next.amount : undefined;
}

/** The line did not reach the server: let the regular expense sync carry the new total. */
function queueExpenseTotalPush(set: ExpenseSet, get: ExpenseGet, expenseId: string): void {
  const row = findExpenseRow(get, expenseId);
  if (!row || row.syncStatus === 'pending') return;
  set((state) => ({
    expenses: state.expenses.map((e) => (e.id === row.id ? { ...e, syncStatus: 'pending' as SyncStatus } : e)),
  }));
  updateExpenseInDb(row.id, {}, row.updatedAt, 'pending').catch((e) =>
    console.warn('Failed to queue the expense total for sync:', e),
  );
}
