import { Platform } from 'react-native';

/** Expenses known to be single-photo receipts this session (skips the parts read). Cleared in `reset()`. */
const noReceiptParts = new Set<string>();
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Expense, ExpenseItem, ExpenseCategorySplit, SyncStatus, MergeExpensesFieldChoices, ExpenseShareDto, ShareType, ReceiptImagePart } from '@budget/shared-types';
import { generateUUID, getStartOfMonth, getEndOfMonth, getStartOfWeek, getEndOfWeek, financialMonth } from '@budget/shared-utils';
import { readAnchorDay } from '@/hooks/useFinancialMonth';
import { localDayKey, transactionDay } from '@/features/analytics/localDayKey';
import { isWithinStatement, type StatementRange } from '@/features/import/statementCheck';
import {
  insertExpense,
  updateExpenseInDb,
  setExpenseServerId,
  softDeleteExpenseInDb,
  softDeleteExpenseByServerId,
  markExpenseDeleteSynced,
  saveReceiptImageLocally,
  getReceiptImageFromDb,
  deleteReceiptImageLocally,
  bulkRenameMerchant,
  bulkMergeMerchants,
  moveExpenseAccountInDb,
} from '@/db/expenseRepository';
import { saveReceiptPartsLocally, deleteReceiptPartsLocally, getReceiptPartsFromDb } from '@/db/receiptPartsRepository';
import { mergeReceiptParts, localExtraParts, extraPartsOf, type IndexedReceiptPart } from '@/features/receipt/receiptPartsView';
import { buildReceiptImageFields } from '@/features/receipt/receiptParts';
import {
  loadItemsByExpenseId,
  insertExpenseItems,
  replaceItemsForExpense,
  insertExpenseItem,
  upsertExpenseItem,
  updateExpenseItemInDb,
  softDeleteExpenseItemInDb,
  deduplicateItemsByExpenseId,
  adoptServerItemId,
} from '@/db/expenseItemRepository';
import { insertExpenseTag, getTagsForExpense } from '@/db/tagRepository';
import { addExpenseToProject, removeExpenseFromProject, getProjectIdForExpense } from '@/db/projectRepository';
import * as tripExpenseShareRepository from '@/db/tripExpenseShareRepository';
import { api } from '@/services/api';
import { maybeEncrypt } from '@/services/encryptionHelper';
import { getDistinctMerchants as computeDistinctMerchants, getMerchantCounts as computeMerchantCounts } from '@/utils/merchant';
import { filterConsumption } from '@/utils/consumption';
import { categoryLabel } from '@/utils/entityLabel';
import { pullAndMergeExpenses, syncPendingExpenses as doSync, resetExpenseSyncThrottle } from './expenseSync';
import { useAccountStore } from './accountStore';
import { useChildStore } from './childStore';
import { categoryPushRef } from '@/features/categories/categoryPushRef';
import { useCategoryStore } from './categoryStore';
import { useGamificationStore } from './gamificationStore';

/**
 * Sentinel for the "Uncategorized" filter option in the expenses screen's
 * category picker (ABA-5xx client request: filter expenses that have NO
 * category). Stored in `filters.categoryId` alongside real category ids;
 * `getFilteredExpenses` resolves it to "categoryId is empty". Chosen to be
 * impossible as a real category id (not a UUID / not the `default-*` shape).
 */
import { UNCATEGORIZED_CATEGORY_FILTER, countsAsUncategorized } from './categoryFilter';
import { isMirrorOwnedRow } from '@/features/groups/groupBudgetMirror';
import { lineDiscountOf, receiptAfterLineEdit } from '@/features/expenses/itemDiscount';
import { compareTransactionsNewestFirst } from '@/features/expenses/transactionOrder';
// Re-exported so existing importers (the filter bar, tests) keep working.
export { UNCATEGORIZED_CATEGORY_FILTER };

interface ExpenseFilters {
  dateRange: 'week' | 'month' | 'year' | 'all' | 'custom';
  categoryId: string | null;
  merchants: string[];
  searchQuery: string;
  /** Show only expenses not yet ticked as matched with the bank (ABA-944). */
  uncheckedOnly?: boolean;
  /** Show only rows that belong to a recurring series (ABA-946). */
  recurringOnly?: boolean;
  /**
   * Dates of an imported statement. Overrides the period and hides cash and planned rows, which a
   * bank cannot confirm. Choosing any period clears it.
   */
  statementRange?: StatementRange;
  customMonth?: number; // 0-11
  customYear?: number;
}

interface CategoryBreakdown {
  categoryId: string | null;
  name: string;
  amount: number;
  percentage: number;
  count: number;
  color?: string;
}

interface ExpenseState {
  expenses: Expense[];
  isLoading: boolean;
  error: string | null;
  /**
   * When the server pull last *succeeded*, or `null` if it has not yet this
   * session. Additive and read by nothing on mobile: it exists because on web
   * SQLite is a mock and `_doPullAndMerge` swallows a failed pull with a
   * `console.warn`, setting no flag — so `expenses.length === 0` cannot tell
   * an empty account apart from a request that never came back. See
   * `resolveWebFirstRun`.
   */
  lastPullAt: number | null;
  /** The account `lastPullAt` belongs to — see the twin field on `incomeStore`. */
  lastPullAccountId: string | null;
  filters: ExpenseFilters;
  expenseItems: Record<string, ExpenseItem[]>;

  // Computed values
  totalThisMonth: number;
  expenseTotalsByCurrency: Record<string, number>;

  // Actions
  loadExpenses: (opts?: { force?: boolean }) => Promise<void>;
  setExpenses: (expenses: Expense[]) => void;
  addExpense: (expense: Omit<Expense, 'id' | 'localId' | 'accountId' | 'createdAt' | 'updatedAt' | 'syncStatus' | 'syncVersion' | 'isDeleted' | 'items' | 'splits'> & { items?: { description: string; canonicalName?: string; quantity?: number; unitPrice?: number; totalPrice: number; lineDiscount?: number | null; sortOrder?: number; categoryId?: string }[]; receiptImageBase64?: string; receiptImageParts?: ReceiptImagePart[]; receiptFingerprint?: string; scanAttestation?: string; mergeWithExpenseId?: string; splits?: { categoryId: string; amount: number; percentage: number; notes?: string }[]; splitType?: ShareType; shares?: ExpenseShareDto[] }) => Promise<Expense>;
  /**
   * Local first, then the push. The returned promise settles when the push does — `true` when the
   * server accepted it, `false` offline / on failure (it never rejects). Callers may ignore it.
   */
  updateExpense: (id: string, updates: Partial<Expense> & { splitType?: ShareType; shares?: ExpenseShareDto[] }) => Promise<boolean>;
  setExpenseProject: (expenseId: string, projectId: string | null) => Promise<void>;
  deleteExpense: (id: string) => void;
  /** Drops the local copy of an expense the SERVER already deleted; nothing is pushed. */
  dropServerDeletedExpense: (serverId: string) => Promise<void>;
  bulkUpdateExpenses: (ids: string[], patch: { categoryId?: string | null; tagIds?: string[]; isDeleted?: boolean }, options?: { awaitServer?: boolean }) => Promise<void>;
  mergeExpenses: (keepId: string, mergeId: string, fieldChoices?: MergeExpensesFieldChoices) => Promise<void>;
  moveExpense: (id: string, targetAccountId: string) => Promise<void>;
  stopRecurringExpense: (id: string) => Promise<void>;
  setFilters: (filters: Partial<ExpenseFilters>) => void;
  /** Ticks every listed expense as checked (offline-first: SQLite, then one server call). */
  markCleared: (ids: string[]) => Promise<boolean>;

  // Expense Items actions
  loadExpenseItems: (expenseId: string) => Promise<ExpenseItem[]>;
  /**
   * `adjustAmount` (ABA-886): a HAND edit of a line moves the expense total by the
   * line's delta, sent with the line so the server writes both in one transaction.
   * Off for "Extract items", which re-reads the same receipt and must not move it.
   */
  addExpenseItem: (expenseId: string, itemData: { description: string; quantity: number; unitPrice: number; totalPrice: number; lineDiscount?: number | null; sortOrder: number }, opts?: { adjustAmount?: boolean }) => ExpenseItem;
  updateExpenseItem: (expenseId: string, itemId: string, updates: Partial<ExpenseItem>, opts?: { adjustAmount?: boolean }) => void;
  deleteExpenseItem: (expenseId: string, itemId: string, opts?: { adjustAmount?: boolean }) => void;

  // Receipt Image actions
  loadReceiptImage: (expenseId: string) => Promise<{ base64: string; mimeType: string } | null>;
  /** Parts 2..N of a long receipt (local first, then the server). Empty = a single-photo receipt. Throws on web when the server read fails (no local copy to fall back on). */
  loadReceiptParts: (expenseId: string) => Promise<IndexedReceiptPart[]>;
  saveReceiptImage: (expenseId: string, imageBase64: string, mimeType?: string) => Promise<void>;
  deleteReceiptImage: (expenseId: string) => Promise<void>;

  // Sync
  syncPendingExpenses: () => Promise<void>;

  // Selectors
  getFilteredExpenses: (opts?: { ignoreUnchecked?: boolean }) => Expense[];
  getDistinctMerchants: () => string[];
  getMerchantCounts: () => { merchant: string; count: number }[];
  renameMerchant: (from: string, to: string | null) => Promise<number>;
  mergeMerchants: (sources: string[], target: string) => Promise<number>;
  getExpensesByCategory: () => CategoryBreakdown[];
  getTrendVsLastPeriod: () => number;

  reset: () => void;
}

export const useExpenseStore = create<ExpenseState>()(
  subscribeWithSelector((set, get) => ({
    expenses: [],
    isLoading: false,
    error: null,
    lastPullAt: null,
    lastPullAccountId: null,
    filters: {
      dateRange: 'month',
      categoryId: null,
      merchants: [],
      searchQuery: '',
    },
    expenseItems: {},

    totalThisMonth: 0,
    expenseTotalsByCurrency: {},

    loadExpenses: (opts) => pullAndMergeExpenses(set as any, get as any, opts),

    setExpenses: (expenses) => set({ expenses }),

    addExpense: async (expenseData) => {
      const { items, receiptImageBase64, receiptImageParts, receiptFingerprint, scanAttestation, mergeWithExpenseId, tagIds, projectId, splits, shares, splitType, ...coreData } = expenseData;
      const id = generateUUID();
      const now = new Date();
      const accountId = useAccountStore.getState().currentAccountId || '';

      const newExpense: Expense = {
        ...coreData,
        id,
        localId: id,
        accountId,
        projectId,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending' as SyncStatus,
        syncVersion: 0,
        isDeleted: false,
      };

      set((state) => ({
        expenses: [newExpense, ...state.expenses],
      }));

      // Await local SQLite writes so data is persisted before navigation
      await insertExpense(newExpense);

      // A receipt replacing the bank's (or a hand-entered) copy of the same purchase: hide that
      // row now; the server folds it into this one when the create lands and
      // the next pull confirms the soft-delete on every device.
      if (mergeWithExpenseId) {
        const bankRow = get().expenses.find(
          (e) =>
            e.id !== id &&
            (e.id === mergeWithExpenseId || e.serverId === mergeWithExpenseId || (e as any).clientId === mergeWithExpenseId),
        );
        if (bankRow) {
          set((state) => ({ expenses: state.expenses.filter((e) => e.id !== bankRow.id) }));
          softDeleteExpenseInDb(bankRow.id, now).catch((e) =>
            console.warn('[expenseStore] addExpense: bank copy soft-delete deferred:', e),
          );
        }
      }

      // Trip expense shares (Group Trip Wallet): only present when the expense
      // was created with a split — a no-op for every other expense create.
      if (shares && shares.length > 0) {
        await tripExpenseShareRepository.deleteAllSharesForExpense(id);
        await tripExpenseShareRepository.bulkInsertShares(
          shares.map((s) => ({
            id: `${id}:${s.userId}`,
            expenseId: id,
            userId: s.userId,
            shareType: splitType ?? 'equal',
            shareAmount: s.value, // exact resolution happens server-side; local copy is a best-effort mirror for offline display
            createdAt: now.toISOString(),
          })),
        );
      }

      if (tagIds && tagIds.length > 0) {
        for (const tagId of tagIds) {
          await insertExpenseTag({
            id: generateUUID(),
            expenseId: id,
            tagId,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
            syncVersion: 0,
          });
        }
      }

      if (projectId) {
        await addExpenseToProject({
          id: generateUUID(),
          projectId,
          expenseId: id,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
          syncVersion: 0,
        });
      }

      // Long receipt: parts 2..N go everywhere part 1 goes, and only with it
      // (see buildReceiptImageFields) — locally here, and in the create below.
      // Parts BEFORE part 1: a concurrent syncPendingExpenses that sees part 1
      // must also see its parts (part 1 alone would wipe them on the server);
      // parts without part 1 are never sent.
      const receiptFields = buildReceiptImageFields(receiptImageBase64, receiptImageParts);
      if (receiptFields.receiptImageParts) {
        await saveReceiptPartsLocally(id, receiptFields.receiptImageParts);
      }
      if (receiptFields.receiptImageBase64) {
        await saveReceiptImageLocally(id, receiptFields.receiptImageBase64);
      }

      if (items && items.length > 0) {
        const expenseItems: ExpenseItem[] = items.map((item, index) => ({
          id: generateUUID(),
          localId: generateUUID(),
          expenseId: id,
          description: item.description,
          canonicalName: item.canonicalName,
          quantity: item.quantity ?? 1,
          unitPrice: item.unitPrice ?? 0,
          totalPrice: item.totalPrice,
          sortOrder: item.sortOrder ?? index,
          // The scanned line discount (ABA-986). Stored AND sent in the create
          // below — the same value on both sides, so adopting the server's lines
          // later changes nothing (R13 stored null here because it was not sent).
          lineDiscount: lineDiscountOf(item),
          categoryId: item.categoryId ?? null,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
          syncStatus: 'pending' as SyncStatus,
          syncVersion: 0,
        }));

        set((state) => ({
          expenseItems: { ...state.expenseItems, [id]: expenseItems },
        }));

        await insertExpenseItems(expenseItems);
      }

      // Fire-and-forget server sync
      const catStore = useCategoryStore.getState();
      const resolveCatId = (catId: string | undefined) => {
        if (!catId) return undefined;
        const cat = catStore.getCategoryById(catId);
        return cat?.name || catId;
      };
      // Item-level categoryId (receipt category splits, ABA) addresses a
      // category by the client's own local id — resolved to its name the same
      // way the top-level category and each split's categoryId already are,
      // since a just-created-locally category has no server row yet and would
      // fail a raw-id lookup server-side.
      const sanitizedItems = items?.map((item) => ({
        description: item.description,
        canonicalName: item.canonicalName,
        quantity: Math.max(0, item.quantity ?? 1),
        unitPrice: Math.max(0, item.unitPrice ?? 0),
        totalPrice: Math.max(0, item.totalPrice ?? 0),
        ...(lineDiscountOf(item) != null ? { lineDiscount: lineDiscountOf(item)! } : {}),
        sortOrder: item.sortOrder,
        categoryId: resolveCatId(item.categoryId),
      }));
      // Mark as syncing immediately to prevent syncPendingExpenses from picking it up
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id ? { ...e, syncStatus: 'synced' as SyncStatus } : e
        ),
      }));
      updateExpenseInDb(id, {}, new Date(), 'synced').catch(() => {});

      maybeEncrypt('expense', {
        description: newExpense.description,
        notes: newExpense.notes,
        merchant: newExpense.merchant,
        amount: newExpense.amount,
        discountAmount: newExpense.discountAmount,
        debtContactName: newExpense.debtContactName,
        locationName: newExpense.location?.name,
        locationLat: newExpense.location?.lat,
        locationLng: newExpense.location?.lng,
      }, accountId).then(({ payload: encPayload, encryptedPayload, encryptionKeyVersion }) => {
        return api.createExpense({
          localId: id,
          amount: encPayload.amount ?? newExpense.amount,
          discountAmount: encPayload.discountAmount ?? newExpense.discountAmount,
          // Deliberately NOT through encPayload: depositAmount is in neither
          // ENCRYPTION_FIELDS tier and is not fed to maybeEncrypt, so a tier-2
          // account stores its deposit in clear. Known gap — see CLAUDE.md.
          depositAmount: newExpense.depositAmount,
          tipAmount: newExpense.tipAmount,
          paymentMethod: newExpense.paymentMethod ?? undefined,
          paymentCard: newExpense.paymentCard ?? undefined,
          isPrivate: newExpense.isPrivate,
          privateUntil: newExpense.privateUntil,
          currencyCode: newExpense.currencyCode,
          description: encPayload.description ?? newExpense.description,
          notes: encPayload.notes ?? newExpense.notes,
          merchant: encPayload.merchant ?? newExpense.merchant,
          // For E2EE accounts the encrypted plaintext comes back zeroed (numbers) /
          // nulled (strings) — use encPayload values directly, never fall back to the
          // plaintext name (that would leak an encrypted field).
          location: newExpense.location
            ? {
                lat: (encPayload.locationLat as number | undefined) ?? newExpense.location.lat,
                lng: (encPayload.locationLng as number | undefined) ?? newExpense.location.lng,
                name: (encPayload.locationName as string | null | undefined) ?? undefined,
              }
            : undefined,
          // Id first, the name only as the server's fallback (ABA-668). Splits
          // and items below still go by name: their DTOs carry no fallback.
          ...categoryPushRef(newExpense.categoryId, newExpense.categoryId ? catStore.getCategoryById(newExpense.categoryId) : null),
          tagIds: tagIds?.length ? tagIds : undefined,
          projectId: projectId || undefined,
          date: newExpense.date instanceof Date ? newExpense.date.toISOString() : newExpense.date,
          source: newExpense.source,
          externalRef: newExpense.externalRef,
          items: sanitizedItems,
          // Part 1 and parts 2..N in ONE create: a create carrying the image
          // without parts deletes the stored parts on the server.
          ...receiptFields,
          // Only on this first push: an offline retry through
          // syncPendingExpenses does not carry it (ABA-603 known gap). The
          // retry does resend the image and its parts for a row the server
          // never acknowledged (see unackedReceiptFields).
          receiptFingerprint,
          // Short-lived token: first push only, never stored in SQLite.
          scanAttestation,
          mergeWithExpenseId,
          splits: splits?.length ? splits.map(s => ({ ...s, categoryId: resolveCatId(s.categoryId) || s.categoryId })) : undefined,
          isDebt: newExpense.isDebt || undefined,
          isDebtRepayment: newExpense.isDebtRepayment || undefined,
          debtContactName: encPayload.debtContactName ?? newExpense.debtContactName,
          debtDueDate: newExpense.debtDueDate instanceof Date ? newExpense.debtDueDate.toISOString() : newExpense.debtDueDate,
          relatedDebtIncomeId: newExpense.relatedDebtIncomeId,
          isRecurring: newExpense.isRecurring || undefined,
          recurringId: newExpense.recurringId,
          recurringPeriod: newExpense.recurringPeriod,
          splitType,
          shares,
          paidByUserId: newExpense.paidByUserId,
          encryptedPayload,
          encryptionKeyVersion,
        } as any);
      }).then((created: any) => {
        // Persist the server PK so anomaly-alert / push deep-links (which address the
        // expense by its SERVER id) can resolve this locally-created row immediately,
        // without waiting for the next full pull to backfill serverId.
        // The response also carries the line items the server created, under
        // the real ids that are the only ones it accepts in a split's
        // `itemIds`. Adopting them here makes a freshly scanned receipt
        // splittable by item straight away, instead of only after some later
        // load happens to refetch it. Same move as `serverId` below, one level
        // down — and the reason the lines are replaced rather than merged is in
        // replaceItemsForExpense's docstring.
        const createdItems: any[] = Array.isArray(created?.items) ? created.items : [];
        if (createdItems.length > 0) {
          const now = new Date();
          const adopted: ExpenseItem[] = createdItems.map((si: any, index: number) => ({
            id: si.id,
            localId: si.id,
            expenseId: id,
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
          }));
          // Child costs: the create response carries no line child, but a line may
          // have been attributed on the confirm card meanwhile. Keep it in memory by
          // position (`sortOrder`, the key the SQLite replace below uses too).
          set((state) => {
            const previousChild = new Map(
              (state.expenseItems[id] ?? []).map((it) => [it.sortOrder, it.childId] as const),
            );
            const withChildren = adopted.map((it) =>
              previousChild.get(it.sortOrder) ? { ...it, childId: previousChild.get(it.sortOrder) } : it,
            );
            return { expenseItems: { ...state.expenseItems, [id]: withChildren } };
          });
          void replaceItemsForExpense(id, adopted).catch((e) =>
            console.warn('Could not adopt the server ids for the receipt lines:', e),
          );
        }

        const serverPk = created?.id;
        if (serverPk && serverPk !== id) {
          set((state) => ({
            expenses: state.expenses.map((exp) =>
              exp.id === id ? { ...exp, serverId: serverPk } : exp
            ),
          }));
          setExpenseServerId(id, serverPk).catch(() => {});
        }
      }).catch((e) => {
        // Revert to pending so syncPendingExpenses can retry later
        set((state) => ({
          expenses: state.expenses.map((exp) =>
            exp.id === id ? { ...exp, syncStatus: 'pending' as SyncStatus } : exp
          ),
        }));
        updateExpenseInDb(id, {}, new Date(), 'pending').catch(() => {});
        console.warn('Expense sync deferred (offline?):', e);
      });

      try { useGamificationStore.getState().checkAchievements(); } catch {}

      return newExpense;
    },

    updateExpense: (id, updates) => {
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id
            ? {
                ...e,
                ...updates,
                updatedAt: new Date(),
                syncStatus: e.syncStatus === 'synced' ? 'pending' : e.syncStatus,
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

        return api.updateExpense(id, updates).then(
          () => true,
          (e) => {
            console.warn('Expense update sync deferred (offline?):', e);
            return false;
          },
        );
      }
      return Promise.resolve(false);
    },

    markCleared: (ids) => {
      const idSet = new Set(ids);
      const now = new Date();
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
        () => true,
        (e) => {
          console.warn('Cleared-through sync deferred (offline?):', e);
          return false;
        },
      );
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
        if (projectId) {
          const now = new Date();
          await addExpenseToProject({
            id: generateUUID(),
            projectId,
            expenseId,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
            syncVersion: 0,
          });
        }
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

      // Acknowledged → the soft-deleted row is done. Otherwise it stays `pending`
      // and syncPendingExpenses resends it (ABA-749).
      api
        .deleteExpense(id)
        .then(() => markExpenseDeleteSynced(id))
        .catch((e) => console.warn('Expense delete sync deferred (offline?):', e));
    },

    dropServerDeletedExpense: async (serverId) => {
      set((state) => ({
        expenses: state.expenses.filter(
          (e) => e.id !== serverId && e.serverId !== serverId && (e as any).clientId !== serverId,
        ),
      }));
      await softDeleteExpenseByServerId(serverId, new Date()).catch((e) =>
        console.warn('[expenseStore] local soft-delete deferred:', e),
      );
    },

    bulkUpdateExpenses: async (ids, patch, options) => {
      const { expenses } = get();
      const now = new Date();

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
          const updates: Record<string, any> = {};
          if (patch.categoryId !== undefined) updates.categoryId = patch.categoryId;
          if (Object.keys(updates).length > 0) {
            await updateExpenseInDb(id, updates, now, 'pending');
          }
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
        await api.bulkUpdateExpenses({ ids, ...patch });
      } else {
        api.bulkUpdateExpenses({ ids, ...patch }).catch((e: any) =>
          console.warn('[expenseStore] bulkUpdate server error:', e?.message || e)
        );
      }
    },

    mergeExpenses: async (keepId, mergeId, fieldChoices) => {
      const { expenses } = get();
      const now = new Date();

      // Resolve survivor and merged row by local id (may be a clientId or localId)
      const survivor = expenses.find(
        (e) => !e.isDeleted && (e.id === keepId || e.localId === keepId || (e as any).clientId === keepId),
      );
      const merged = expenses.find(
        (e) => !e.isDeleted && (e.id === mergeId || e.localId === mergeId || (e as any).clientId === mergeId),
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

    setFilters: (filters) =>
      set((state) => {
        const next = { ...state.filters, ...filters };
        if ('dateRange' in filters && !('statementRange' in filters)) delete next.statementRange;
        return { filters: next };
      }),

    // ── Expense Items ──────────────────────────────────────────────────────────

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
            const serverItems: any[] = await api.getExpenseItems(expenseId);
            if (serverItems && serverItems.length > 0) {
              const now = new Date();
              // Child costs: the server's line child (a server PK) as a local child id.
              // `undefined` = unknown here; replaceItemsForExpense then keeps the local value.
              const serverChildIds = [
                ...new Set(serverItems.map((si: any) => si.childId).filter((v: unknown): v is string => typeof v === 'string')),
              ];
              let childIdMap = new Map<string, string>();
              if (serverChildIds.length > 0) {
                try {
                  childIdMap = await useChildStore.getState().resolveServerChildIds(serverChildIds);
                } catch (e) {
                  console.warn('Line child ids not mapped:', e instanceof Error ? e.message : String(e));
                }
              }
              const localChildId = (si: any): string | null | undefined =>
                si.childId === undefined ? undefined : si.childId === null ? null : childIdMap.get(si.childId);
              items = serverItems.map((si: any, index: number) => ({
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
        ? moveExpenseForLineEdit(expenseId, null, null, itemData)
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
        .then(async (created: any) => {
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
          if (expenseAmount !== undefined) queueExpenseTotalPush(expenseId);
        });

      return newItem;
    },

    updateExpenseItem: (expenseId: string, itemId: string, updates: Partial<ExpenseItem>, opts) => {
      const now = new Date();
      const before = (get().expenseItems[expenseId] ?? []).find((item) => item.id === itemId);
      const expenseAmount =
        opts?.adjustAmount && before && (updates.totalPrice !== undefined || updates.lineDiscount !== undefined)
          ? moveExpenseForLineEdit(expenseId, itemId, before, { ...before, ...updates })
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
        .updateExpenseItem(expenseId, itemId, { ...(updates as any), expenseAmount })
        .catch((e) => {
          console.warn('Expense item edit not pushed:', e);
          if (expenseAmount !== undefined) queueExpenseTotalPush(expenseId);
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
          ? moveExpenseForLineEdit(expenseId, itemId, before, null)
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
        if (expenseAmount !== undefined) queueExpenseTotalPush(expenseId);
      });
    },

    // ── Receipt Image ──────────────────────────────────────────────────────────

    loadReceiptImage: async (expenseId: string): Promise<{ base64: string; mimeType: string } | null> => {
      try {
        const local = await getReceiptImageFromDb(expenseId);
        if (local) return local;

        try {
          const result = await api.getReceiptImage(expenseId);
          if (result?.imageBase64) {
            const mimeType = result.mimeType || 'image/jpeg';
            await saveReceiptImageLocally(expenseId, result.imageBase64, mimeType);
            return { base64: result.imageBase64, mimeType };
          }
        } catch { /* offline */ }

        return null;
      } catch (e) {
        console.error('Failed to load receipt image:', e);
        return null;
      }
    },

    loadReceiptParts: async (expenseId: string): Promise<IndexedReceiptPart[]> => {
      const local = localExtraParts(await getReceiptPartsFromDb(expenseId));
      if (local.length > 0) return local;
      if (noReceiptParts.has(expenseId)) return [];
      // Parts-only read (`from=2`): a single-photo receipt costs no bytes. A
      // failure THROWS on every platform — reading it as "no parts" would let
      // Extract items replace the line items from part 1 alone.
      const all = await api.getReceiptParts(expenseId, { from: 2 });
      const parts = mergeReceiptParts(
        local,
        extraPartsOf(all.map((p) => ({ index: p.index, imageBase64: p.imageBase64, mimeType: p.mimeType }))),
      );
      if (parts.length === 0) {
        noReceiptParts.add(expenseId);
      } else {
        await saveReceiptPartsLocally(
          expenseId,
          parts.map((p) => ({ imageBase64: p.imageBase64, mimeType: p.mimeType })),
        ).catch((e) => console.warn('[expenseStore] receipt parts not cached locally:', e));
      }
      return parts;
    },

    saveReceiptImage: async (expenseId: string, imageBase64: string, mimeType?: string) => {
      try {
        await saveReceiptImageLocally(expenseId, imageBase64, mimeType);
        // Replacing part 1 deletes the other parts on the server; mirror it.
        await deleteReceiptPartsLocally(expenseId).catch((e) =>
          console.warn('[expenseStore] local receipt parts not cleared:', e),
        );
        api.saveReceiptImage(expenseId, imageBase64, mimeType).catch((e) =>
          console.warn('Receipt image sync deferred (offline?):', e),
        );
      } catch (e) {
        console.error('Failed to save receipt image:', e);
      }
    },

    deleteReceiptImage: async (expenseId: string) => {
      try {
        await deleteReceiptImageLocally(expenseId);
        await deleteReceiptPartsLocally(expenseId).catch((e) =>
          console.warn('[expenseStore] local receipt parts not cleared:', e),
        );
        await api.deleteReceiptImage(expenseId);
      } catch (e) {
        console.error('Failed to delete receipt image:', e);
      }
    },

    // ── Sync ───────────────────────────────────────────────────────────────────

    syncPendingExpenses: () => doSync(set as any, get as any),

    reset: () => {
      // Clear the module-scope sync throttle too, or the next `loadExpenses`
      // decides the (now empty) store is fresh and skips the server. See
      // `resetExpenseSyncThrottle`.
      resetExpenseSyncThrottle();
      noReceiptParts.clear();
      // A statement's dates belong to the account it was imported into.
      set((state) => ({ filters: { ...state.filters, statementRange: undefined } }));
      set({ expenses: [], expenseItems: {}, isLoading: false, error: null, lastPullAt: null, lastPullAccountId: null, totalThisMonth: 0, expenseTotalsByCurrency: {} });
    },

    // ── Selectors ──────────────────────────────────────────────────────────────

    getFilteredExpenses: (opts) => {
      const { expenses, filters } = get();
      let filtered = expenses.filter((e) => !e.isDeleted);

      const now = new Date();
      const range = filters.statementRange;
      if (range) {
        filtered = filtered.filter((e) =>
          isWithinStatement(
            { day: localDayKey(e.date), paymentMethod: e.paymentMethod, isPlanned: e.isPlanned },
            range,
          ),
        );
      } else if (filters.dateRange === 'custom' && filters.customMonth != null && filters.customYear != null) {
        const startDate = new Date(filters.customYear, filters.customMonth, 1);
        const endDate = new Date(filters.customYear, filters.customMonth + 1, 0, 23, 59, 59, 999);
        filtered = filtered.filter((e) => {
          const d = new Date(e.date);
          return d >= startDate && d <= endDate;
        });
      } else if (filters.dateRange !== 'all') {
        let startDate: Date;
        let endDate: Date;
        switch (filters.dateRange) {
          case 'week':
            startDate = getStartOfWeek(now);
            endDate = getEndOfWeek(now);
            break;
          case 'month':
            startDate = getStartOfMonth(now);
            endDate = getEndOfMonth(now);
            break;
          case 'year':
            startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
            endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
            break;
          default:
            startDate = new Date(0);
            endDate = now;
        }
        filtered = filtered.filter((e) => {
          const d = new Date(e.date);
          return d >= startDate && d <= endDate;
        });
      }

      if (filters.categoryId === UNCATEGORIZED_CATEGORY_FILTER) {
        // "Без категории" — every row the UI already labels that way, which
        // includes one carrying a category id this device cannot resolve, not
        // only one with no category at all. See `countsAsUncategorized`.
        const catState = useCategoryStore.getState();
        const resolution = {
          isInitialized: catState.isInitialized,
          hasCategories: catState.categories.length > 0,
          resolve: (id: string) => catState.getCategoryById(id),
        };
        filtered = filtered.filter((e) => countsAsUncategorized(e.categoryId, resolution));
      } else if (filters.categoryId) {
        filtered = filtered.filter((e) => e.categoryId === filters.categoryId);
      }

      if (filters.merchants.length > 0) {
        filtered = filtered.filter((e) => e.merchant != null && filters.merchants.includes(e.merchant));
      }

      if (filters.uncheckedOnly && !opts?.ignoreUnchecked) {
        filtered = filtered.filter((e) => !e.isCleared);
      }

      if (filters.recurringOnly) {
        filtered = filtered.filter((e) => !!e.isRecurring);
      }

      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (e) =>
            e.description?.toLowerCase().includes(query) ||
            e.notes?.toLowerCase().includes(query) ||
            e.merchant?.toLowerCase().includes(query)
        );
      }

      return filtered.sort(compareTransactionsNewestFirst);
    },

    getDistinctMerchants: () => computeDistinctMerchants(get().expenses),

    getMerchantCounts: () => computeMerchantCounts(get().expenses),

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

    getExpensesByCategory: () => {
      const filtered = get().getFilteredExpenses();
      const total = filtered.reduce((sum, e) => sum + e.amount, 0);
      if (total === 0) return [];

      const categoryMap = new Map<string | null, { amount: number; count: number }>();
      filtered.forEach((expense) => {
        const key = expense.categoryId || null;
        const current = categoryMap.get(key) || { amount: 0, count: 0 };
        categoryMap.set(key, { amount: current.amount + expense.amount, count: current.count + 1 });
      });

      const catStore = useCategoryStore.getState();
      return Array.from(categoryMap.entries())
        .map(([categoryId, data]) => ({
          categoryId,
          name: categoryLabel(categoryId ? catStore.getCategoryById(categoryId) : undefined),
          amount: data.amount,
          percentage: (data.amount / total) * 100,
          count: data.count,
        }))
        .sort((a, b) => b.amount - a.amount);
    },

    getTrendVsLastPeriod: () => {
      const { expenses, filters } = get();
      const now = new Date();

      let currentStart: Date;
      let currentEnd: Date;
      let previousStart: Date;
      let previousEnd: Date;

      switch (filters.dateRange) {
        case 'week':
          currentStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          currentEnd = now;
          previousStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
          previousEnd = currentStart;
          break;
        case 'year':
          currentStart = new Date(now.getFullYear(), 0, 1);
          currentEnd = now;
          previousStart = new Date(now.getFullYear() - 1, 0, 1);
          previousEnd = new Date(now.getFullYear() - 1, 11, 31);
          break;
        case 'month':
        default: {
          currentStart = getStartOfMonth(now);
          currentEnd = getEndOfMonth(now);
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          previousStart = getStartOfMonth(lastMonth);
          previousEnd = getEndOfMonth(lastMonth);
          break;
        }
      }

      const currentTotal = expenses
        .filter((e) => !e.isDeleted)
        .filter((e) => { const d = new Date(e.date); return d >= currentStart && d <= currentEnd; })
        .reduce((sum, e) => sum + e.amount, 0);

      const previousTotal = expenses
        .filter((e) => !e.isDeleted)
        .filter((e) => { const d = new Date(e.date); return d >= previousStart && d <= previousEnd; })
        .reduce((sum, e) => sum + e.amount, 0);

      if (previousTotal === 0) return 0;
      return ((currentTotal - previousTotal) / previousTotal) * 100;
    },
  }))
);

// Exported so this is directly unit-testable (see
// `__tests__/expenseTotalsByCurrency.test.ts`) — the model is
// `widgetData.test.ts`: call the real function and assert on what it produced,
// so deleting the `filterConsumption` call below makes the test fail.
/**
 * "This month" is the account's FINANCIAL month (salary on the 10th → 10th–9th,
 * calendar month without an anchor), the same window the budgets and the
 * Analytics month view use (ABA-778). Each row is placed by its calendar day
 * (`transactionDay`), so a server date-only row is not shifted west of UTC.
 */
export function computeExpenseTotalsByCurrency(expenses: Expense[], anchorDay: number | null = readAnchorDay(), now: Date = new Date()): Record<string, number> {
  const { start: startOfMonth, end: endOfMonth } = financialMonth(now, anchorDay);

  const totals: Record<string, number> = {};
  // filterConsumption drops split-receivable debt rows — the money already
  // left the account as the original receipt expense, so counting the
  // receivable too would double the spend for one bill. This feeds
  // `expenseTotalsByCurrency`/`totalThisMonth` -> `convertedExpenseTotal`,
  // which drives the home "Total expenses" widget and the savings-rate
  // calculation, so it must agree with the Analytics tab (which already goes
  // through `filterConsumption` via `useFilteredTransactions`). See
  // `src/utils/consumption.ts` for the full accounting rationale.
  filterConsumption(expenses)
    .filter((e) => !e.isDeleted)
    .filter((e) => {
      const expenseDate = transactionDay(e.date);
      return expenseDate >= startOfMonth && expenseDate <= endOfMonth;
    })
    .forEach((e) => {
      totals[e.currencyCode] = (totals[e.currencyCode] || 0) + e.amount;
    });
  return totals;
}

// Auto-recompute totalThisMonth whenever expenses change
/**
 * Recomputes the month totals in place. Exported so a screen can call it when
 * the financial month moves (anchor edited, account switched) — that changes
 * the window without changing a single row (ABA-778).
 */
export function recomputeExpenseTotals(expenses: Expense[] = useExpenseStore.getState().expenses) {
  const expenseTotalsByCurrency = computeExpenseTotalsByCurrency(expenses);
  const accountCurrency = useAccountStore.getState().currentAccount?.()?.currencyCode || 'USD';
  useExpenseStore.setState({ totalThisMonth: expenseTotalsByCurrency[accountCurrency] || 0, expenseTotalsByCurrency });
}

useExpenseStore.subscribe(
  (s) => s.expenses,
  (expenses) => {
    const expenseTotalsByCurrency = computeExpenseTotalsByCurrency(expenses);
    const accountCurrency = useAccountStore.getState().currentAccount?.()?.currencyCode || 'USD';
    const totalThisMonth = expenseTotalsByCurrency[accountCurrency] || 0;

    useExpenseStore.setState({ totalThisMonth, expenseTotalsByCurrency });

    clearTimeout((globalThis as any).__widgetRefreshTimer);
    (globalThis as any).__widgetRefreshTimer = setTimeout(() => {
      const { refreshWidgetData } = require('@/services/widgetData');
      refreshWidgetData();
    }, 1000);
  },
);

// ── ABA-886: a hand-edited receipt line moves the expense total ─────────────────

function findExpenseRow(expenseId: string): Expense | undefined {
  // Same id matching as the detail route: items are keyed by whichever id it was opened with.
  return useExpenseStore
    .getState()
    .expenses.find(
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
  expenseId: string,
  itemId: string | null,
  before: { totalPrice: number; lineDiscount?: number | null } | null,
  after: { totalPrice: number; lineDiscount?: number | null } | null,
): number | undefined {
  const row = findExpenseRow(expenseId);
  if (!row || isMirrorOwnedRow(row)) return undefined;
  const others = (useExpenseStore.getState().expenseItems[expenseId] ?? []).filter(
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
  useExpenseStore.setState((state) => ({
    expenses: state.expenses.map((e) => (e.id === row.id ? { ...e, ...updates, updatedAt } : e)),
  }));
  updateExpenseInDb(row.id, updates, updatedAt, row.syncStatus).catch((e) =>
    console.warn('Failed to save the moved expense total in SQLite:', e),
  );
  return amountChanged ? next.amount : undefined;
}

/** The line did not reach the server: let the regular expense sync carry the new total. */
function queueExpenseTotalPush(expenseId: string): void {
  const row = findExpenseRow(expenseId);
  if (!row || row.syncStatus === 'pending') return;
  useExpenseStore.setState((state) => ({
    expenses: state.expenses.map((e) => (e.id === row.id ? { ...e, syncStatus: 'pending' as SyncStatus } : e)),
  }));
  updateExpenseInDb(row.id, {}, row.updatedAt, 'pending').catch((e) =>
    console.warn('Failed to queue the expense total for sync:', e),
  );
}
