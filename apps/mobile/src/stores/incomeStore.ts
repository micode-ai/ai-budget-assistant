import { Platform } from 'react-native';
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Income, Currency, IncomeSource, SyncStatus } from '@budget/shared-types';
import { generateUUID, getStartOfMonth, getEndOfMonth, getStartOfWeek, getEndOfWeek, financialMonth } from '@budget/shared-utils';
import { readAnchorDay } from '@/hooks/useFinancialMonth';
import { transactionDay } from '@/features/analytics/localDayKey';
import {
  loadAllIncomes,
  insertIncome,
  upsertIncome,
  updateIncomeInDb,
  softDeleteIncomeInDb,
  setIncomeChildBenefit,
  loadUnsentIncomes,
  markIncomeDeleteSynced,
} from '@/db/incomeRepository';
import { readIncomeSyncState, syncPendingIncomeDeletes } from './incomeSync';
import { isRetriableSyncError, unsentOutsideStore } from './syncRetry';
import { acknowledgeBulk, soleUnsentEdits } from './bulkAcknowledge';
import { changedDuringPush, isTransferIncomeId, keepUnsentInMemory, protectedRowIds, settlePush, truncatedBefore } from './pullProtection';
import { clearUnsentCreates, forgetUnsentCreate, keepUnsentCreate, unsentCreateOf } from './unsentCreates';
import { rememberWebDelete, settleWebDelete } from './webPendingDeletes';
import { insertIncomeTag, getTagsForIncome } from '@/db/tagRepository';
import { getCategoryById as getCategoryFromDb, upsertCategory } from '@/db/categoryRepository';
import { categoryPushRef } from '@/features/categories/categoryPushRef';
import { setLastSyncTime } from '@/db/syncMetadataRepository';
import { withTransaction } from '@/db/client';
import { api } from '@/services/api';
import { useAccountStore } from './accountStore';
import { maybeEncrypt, maybeDecrypt } from '@/services/encryptionHelper';
import { markReadable, noteReadable } from '@/services/readableRows';
import { sendUpdate, withSealedValues } from '@/services/encryptedWrite';
import { useCategoryStore } from './categoryStore';
import { useGamificationStore } from './gamificationStore';
import { UNCATEGORIZED_CATEGORY_FILTER, countsAsUncategorized } from './categoryFilter';
import { createAccountScopedInflight } from './accountScopedInflight';
import { filterIncomeConsumption } from '@/utils/consumption';
import { serverChildRef, useChildStore } from './childStore';
import { compareTransactionsNewestFirst } from '@/features/expenses/transactionOrder';

interface IncomeFilters {
  dateRange: 'week' | 'month' | 'year' | 'all' | 'custom';
  categoryId: string | null;
  searchQuery: string;
  customMonth?: number; // 0-11
  customYear?: number;
}

interface IncomeState {
  incomes: Income[];
  isLoading: boolean;
  error: string | null;
  /**
   * When the server pull last *succeeded*, or `null` if it has not yet this
   * session. Additive and read by nothing on mobile — the incomes half of the
   * evidence `resolveWebFirstRun` needs to tell an empty account apart from a
   * pull that never answered. See the twin field on `expenseStore`.
   */
  lastPullAt: number | null;
  /**
   * The account `lastPullAt` belongs to. Cleared with it when a load starts for another account,
   * so a successful pull on account A is never read as evidence about account B (a swallowed
   * failure on B would otherwise leave A's stamp standing). See `pullStampForAccount`.
   */
  lastPullAccountId: string | null;
  filters: IncomeFilters;

  totalThisMonth: number;
  incomeTotalsByCurrency: Record<string, number>;

  loadIncomes: (opts?: { force?: boolean }) => Promise<void>;
  addIncome: (income: {
    userId: string;
    amount: number;
    currencyCode: Currency;
    description?: string;
    notes?: string;
    categoryId?: string;
    tagIds?: string[];
    projectId?: string;
    date: Date;
    source?: IncomeSource;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
    debtContactName?: string;
    debtDueDate?: Date;
    relatedDebtExpenseId?: string;
  }) => Promise<Income>;
  updateIncome: (id: string, updates: Partial<Income>) => void;
  bulkUpdateIncomes: (
    ids: string[],
    patch: { categoryId: string | null },
    options?: { awaitServer?: boolean },
  ) => Promise<void>;
  deleteIncome: (id: string) => void;
  setFilters: (filters: Partial<IncomeFilters>) => void;

  /** `retryRefused` also resends rows the server refused before (the user asked for a sync). */
  syncPendingIncomes: (opts?: { retryRefused?: boolean }) => Promise<void>;

  getFilteredIncomes: () => Income[];

  reset: () => void;
}

/**
 * "This month" is the account's FINANCIAL month (salary on the 10th → 10th–9th,
 * calendar month without an anchor), the same window the budgets and the
 * Analytics month view use (ABA-778). Each row is placed by its calendar day
 * (`transactionDay`), so a server date-only row is not shifted west of UTC.
 */
export function computeIncomeTotalsByCurrency(incomes: Income[], anchorDay: number | null = readAnchorDay(), now: Date = new Date()): Record<string, number> {
  const { start: startOfMonth, end: endOfMonth } = financialMonth(now, anchorDay);

  const totals: Record<string, number> = {};
  // filterIncomeConsumption drops split-receivable incomes (shared-groups
  // phase 2, task H1) — the income mirror of `computeExpenseTotalsByCurrency`.
  // This feeds `convertedIncomeTotal` (home "Total income" and savings rate).
  filterIncomeConsumption(incomes)
    .filter((i) => !i.isDeleted)
    .filter((i) => {
      const incomeDate = transactionDay(i.date);
      return incomeDate >= startOfMonth && incomeDate <= endOfMonth;
    })
    .forEach((i) => {
      totals[i.currencyCode] = (totals[i.currencyCode] || 0) + i.amount;
    });
  return totals;
}

// Module-level state for coalescing concurrent loadIncomes calls and
// skipping redundant server pulls within a short window.
const _loadIncomesInflight = createAccountScopedInflight();
let _lastIncomesSyncAt = 0;
let _lastIncomesSyncedAccountId: string | null = null;
const INCOMES_SYNC_SKIP_WINDOW_MS = 30_000;

export const useIncomeStore = create<IncomeState>()(
  subscribeWithSelector((set, get) => ({
    incomes: [],
    isLoading: false,
    error: null,
    lastPullAt: null,
    lastPullAccountId: null,
    filters: {
      dateRange: 'month',
      categoryId: null,
      searchQuery: '',
    },

    totalThisMonth: 0,
    incomeTotalsByCurrency: {},

    loadIncomes: (opts?: { force?: boolean }) => {
      // Coalesce per account — see accountScopedInflight.ts for why an
      // account-blind guard left the new account unloaded after a switch.
      return _loadIncomesInflight(useAccountStore.getState().currentAccountId, async () => {
      set({ isLoading: true, error: null });
      try {
        const accountId = useAccountStore.getState().currentAccountId;
        if (!accountId) {
          set({ incomes: [], isLoading: false });
          return;
        }

        // The pull stamp is per account: a load for another account voids it until this account's
        // own pull succeeds (see `lastPullAccountId`).
        if (get().lastPullAccountId !== accountId) set({ lastPullAt: null, lastPullAccountId: null });

        // 1. Show local data immediately
        const localIncomes = await loadAllIncomes(accountId);
        if (useAccountStore.getState().currentAccountId !== accountId) return;

        // On web SQLite is a no-op mock, so `localIncomes` is ALWAYS empty.
        // Blindly setting it here wipes the in-memory rows a previous server
        // pull populated; combined with the sync-skip early-return below, the
        // list would then stay blank on every re-hydrate within the skip window
        // (e.g. switching to the Income tab) — which is why nothing showed on
        // web. Only clobber when the local read has data, or when the in-memory
        // rows belong to a DIFFERENT account (so account-switch still clears).
        const inMemorySameAccount =
          get().incomes.length === 0 || get().incomes[0].accountId === accountId;
        if (Platform.OS !== 'web' || localIncomes.length > 0 || !inMemorySameAccount) {
          set({ incomes: localIncomes, isLoading: false });
        } else {
          set({ isLoading: false });
        }

        // Skip server-pull if we synced recently for this account (unless forced).
        const msSinceLastSync = Date.now() - _lastIncomesSyncAt;
        const recent = _lastIncomesSyncedAccountId === accountId && msSinceLastSync < INCOMES_SYNC_SKIP_WINDOW_MS;
        // On web the in-memory rows are the only copy, and a load for another account wiped them
        // along with this account's stamp — so skip only while the stamp is still ours.
        const stampIsOurs = Platform.OS !== 'web' || get().lastPullAccountId === accountId;
        if (recent && !opts?.force && stampIsOurs) return;

        // 2. Sync pending local → server
        //    Awaited (bounded): a list requested beside the push still held the old values.
        await settlePush(
          get().syncPendingIncomes({ retryRefused: opts?.force }),
          () => useAccountStore.getState().currentAccountId !== accountId,
        );
        if (useAccountStore.getState().currentAccountId !== accountId) return;
        const stateBefore = await readIncomeSyncState(accountId, localIncomes);

        // 3. Pull from server → local
        try {
          const requestedAt = Date.now();
          const serverResult = await api.getIncomes();
          if (useAccountStore.getState().currentAccountId !== accountId) return;
          // An edit or a delete the server has not acknowledged wins over the server's copy
          // (ABA-754 for deletes, ABA-1102 for edits).
          const unsent = protectedRowIds(stateBefore, await readIncomeSyncState(accountId, [], requestedAt));
          const serverIncomes = serverResult.data.filter(
            (si: any) => !unsent.has(si.clientId || si.id),
          );
          const cutOffAt = truncatedBefore(serverResult);

          // -------- PHASE A: build local lookup + dedup category map --------
          const localById = new Map<string, Income>();
          for (const i of localIncomes) localById.set(i.id, i);

          const categoryUpserts = new Map<string, Parameters<typeof upsertCategory>[0]>();
          for (const si of serverIncomes) {
            // An encrypted category is written by the category pull, which decrypts it.
            if (si.category && si.category.id && !(si.category as { encryptedPayload?: string | null }).encryptedPayload && !categoryUpserts.has(si.category.id)) {
              const c = si.category;
              const cn = new Date();
              categoryUpserts.set(c.id, {
                id: c.id,
                accountId: si.accountId,
                userId: c.userId ?? undefined,
                name: c.name,
                icon: c.icon ?? undefined,
                color: c.color ?? undefined,
                type: c.type || 'income',
                isSystem: c.isSystem ?? false,
                parentId: c.parentId ?? undefined,
                // Absent = keep the local row's key (upsertCategory); null clears it.
                systemKey: c.systemKey,
                nameCustomized: c.nameCustomized,
                createdAt: c.createdAt ? new Date(c.createdAt) : cn,
                updatedAt: c.updatedAt ? new Date(c.updatedAt) : cn,
                isDeleted: c.isDeleted ?? false,
                syncVersion: c.syncVersion ?? 0,
              });
            }
          }

          // -------- PHASE B: decrypt every server record in parallel --------
          const decryptedAll = await Promise.all(serverIncomes.map((si) => maybeDecrypt('income', si, si.accountId, localById.get(si.clientId || si.id))));

          // Child costs: the 800+ mark arrives as a server child PK; map it to
          // the local child id. Best effort — never fails the income pull.
          let childIdMap = new Map<string, string>();
          try {
            const benefitChildIds = [
              ...new Set(serverIncomes.map((si: any) => si.childBenefitChildId).filter((v: unknown): v is string => typeof v === 'string')),
            ];
            if (benefitChildIds.length > 0) {
              childIdMap = await useChildStore.getState().resolveServerChildIds(benefitChildIds);
            }
          } catch (e) {
            console.warn('Child id mapping skipped (incomes):', e instanceof Error ? e.message : String(e));
          }
          if (useAccountStore.getState().currentAccountId !== accountId) return;
          /** undefined = leave the local value (absent, or a child not known on this device yet). */
          const mappedBenefitChild = (si: any): string | null | undefined => {
            if (si.childBenefitChildId === undefined) return undefined;
            if (si.childBenefitChildId === null) return null;
            return childIdMap.get(si.childBenefitChildId);
          };

          // -------- PHASE C: build Income objects --------
          const builtIncomes: Income[] = serverIncomes.map((si, i) => {
            const incomeId = si.clientId || si.id;
            const localIncome = localById.get(incomeId);
            const serverCategoryId = si.categoryId ?? si.category?.id ?? undefined;
            const decrypted = decryptedAll[i];
            return {
              id: incomeId,
              localId: incomeId,
              serverId: si.id,
              userId: decrypted.userId,
              accountId: decrypted.accountId,
              amount: Number(decrypted.amount),
              currencyCode: decrypted.currencyCode,
              description: decrypted.description ?? undefined,
              notes: decrypted.notes ?? undefined,
              categoryId: serverCategoryId || localIncome?.categoryId,
              date: new Date(decrypted.date),
              source: (decrypted.source ?? 'manual') as Income['source'],
              isDebt: decrypted.isDebt || false,
              isDebtRepayment: decrypted.isDebtRepayment || false,
              isSplitReceivable: decrypted.isSplitReceivable || false,
              childBenefitChildId: mappedBenefitChild(si) ?? localIncome?.childBenefitChildId ?? null,
              debtContactName: decrypted.debtContactName ?? undefined,
              debtDueDate: decrypted.debtDueDate ? new Date(decrypted.debtDueDate) : undefined,
              relatedDebtExpenseId: decrypted.relatedDebtExpenseId ?? undefined,
              createdByUserName: si.createdByUserName ?? null,
              createdByApp: si.createdByApp ?? null,
              createdAt: new Date(decrypted.createdAt),
              updatedAt: new Date(decrypted.updatedAt),
              isDeleted: decrypted.isDeleted || false,
              syncStatus: 'synced' as SyncStatus,
              syncVersion: decrypted.syncVersion || 0,
            };
          });

          // -------- PHASE D: single SQLite transaction for ALL writes --------
          const serverIdSet = new Set<string>(serverIncomes.map((si: any) => si.clientId || si.id));
          // Read again: a large encrypted account decrypts for seconds, long enough for an edit.
          const keep = protectedRowIds(stateBefore, await readIncomeSyncState(accountId, []));
          await withTransaction(async () => {
              for (const c of categoryUpserts.values()) {
                try { await upsertCategory(c); } catch { /* skip */ }
              }
              for (const inc of builtIncomes) {
                if (keep.has(inc.id)) continue;
                await upsertIncome(inc);
              }
              for (let i = 0; i < serverIncomes.length; i++) {
                const si = serverIncomes[i];
                const incomeId = builtIncomes[i].id;
                if (keep.has(incomeId)) continue;
                if (si.incomeTags && Array.isArray(si.incomeTags) && si.incomeTags.length > 0) {
                  const localTags = await getTagsForIncome(incomeId);
                  if (localTags.length === 0) {
                    const tagNow = new Date();
                    for (const it of si.incomeTags) {
                      const tagId = it.tagId ?? it.tag?.id;
                      if (!tagId) continue;
                      try {
                        await insertIncomeTag({
                          id: it.id,
                          incomeId,
                          tagId,
                          createdAt: it.createdAt ? new Date(it.createdAt) : tagNow,
                          updatedAt: it.updatedAt ? new Date(it.updatedAt) : tagNow,
                          isDeleted: it.isDeleted || false,
                          syncVersion: it.syncVersion ?? 0,
                        });
                      } catch { /* duplicate */ }
                    }
                  }
                }
              }
              for (const local of localIncomes) {
                if (local.syncStatus !== 'synced' || serverIdSet.has(local.id) || keep.has(local.id)) continue;
                // Past the end of a capped list: its absence says nothing.
                if (cutOffAt !== null && new Date(local.date).getTime() <= cutOffAt) continue;
                // Already gone on the server: nothing to resend.
                await softDeleteIncomeInDb(local.id, new Date(), 'synced');
              }
            });

          // Child costs: write the pulled 800+ mark (kept out of upsertIncome so a
          // re-upsert never clears a mark). A locally pending income is newer.
          try {
            for (let i = 0; i < serverIncomes.length; i++) {
              const target = mappedBenefitChild(serverIncomes[i]);
              if (target === undefined) continue;
              const local = localById.get(builtIncomes[i].id);
              if (keep.has(builtIncomes[i].id)) continue;
              if ((local?.childBenefitChildId ?? null) !== target) {
                await setIncomeChildBenefit(builtIncomes[i].id, target);
              }
            }
          } catch (e) {
            console.warn('Child benefit mark merge skipped:', e instanceof Error ? e.message : String(e));
          }

          // Refresh category store so UI picks up newly synced data.
          // AWAITED so the next hydrate cycle doesn't contend with a background
          // SQLite read for categories.
          await useCategoryStore.getState().loadCategories();

          // Reload from SQLite after merge
          const merged = await loadAllIncomes(accountId);
          if (useAccountStore.getState().currentAccountId !== accountId) return;
          // Web (no real SQLite): the read-back is empty, so fall back to the
          // freshly-built server rows instead of dropping everything.
          // Its unsent rows live only in the store, so they are carried over.
          const finalIncomes =
            merged.length > 0
              ? merged
              : keepUnsentInMemory(
                  builtIncomes.filter((i) => !i.isDeleted && !keep.has(i.id)),
                  Platform.OS === 'web' ? get().incomes.filter((i) => i.accountId === accountId && !i.isDeleted) : [],
                  (i) => i.syncStatus !== 'synced',
                );
          set({ incomes: finalIncomes, lastPullAt: Date.now(), lastPullAccountId: accountId });
          builtIncomes.forEach((inc, i) => noteReadable('income', inc.id, decryptedAll[i]));
          setLastSyncTime(Date.now());
          _lastIncomesSyncAt = Date.now();
          _lastIncomesSyncedAccountId = accountId;
        } catch (e) {
          console.warn('Server pull skipped (incomes):', e);
        }
      } catch (e) {
        console.error('Failed to load incomes from SQLite:', e);
        set({ error: 'Failed to load incomes', isLoading: false });
      }
      });
    },

    addIncome: async (incomeData) => {
      const { tagIds, projectId, ...coreData } = incomeData;
      const id = generateUUID();
      const now = new Date();
      const accountId = useAccountStore.getState().currentAccountId || '';

      const newIncome: Income = {
        ...coreData,
        id,
        localId: id,
        accountId,
        source: coreData.source ?? 'manual',
        isDebt: coreData.isDebt || false,
        isDebtRepayment: coreData.isDebtRepayment || false,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending' as SyncStatus,
        syncVersion: 0,
        isDeleted: false,
      };

      set((state) => ({
        incomes: [newIncome, ...state.incomes],
      }));

      await insertIncome(newIncome);

      // Save tag associations to income_tags join table
      if (tagIds && tagIds.length > 0) {
        for (const tagId of tagIds) {
          await insertIncomeTag({
            id: generateUUID(),
            incomeId: id,
            tagId,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
            syncVersion: 0,
          });
        }
      }

      // Id first, name only as the server's fallback (ABA-668) — see categoryPushRef.
      const category = newIncome.categoryId ? await getCategoryFromDb(newIncome.categoryId) : null;

      // No local table links an income to a project, and web keeps no tags either.
      keepUnsentCreate(id, { tagIds, projectId });
      markReadable('income', id);
      // Fire-and-forget server sync with encryption
      maybeEncrypt('income', {
        description: newIncome.description,
        notes: newIncome.notes,
        amount: newIncome.amount,
        debtContactName: newIncome.debtContactName,
      }, accountId, { patient: true }).then(({ payload: encPayload, encryptedPayload, encryptionKeyVersion }) => {
        return api.createIncome({
          localId: id,
          amount: encPayload.amount,
          currencyCode: newIncome.currencyCode,
          description: encPayload.description,
          notes: encPayload.notes,
          // Once the key is settled: only then is it known whether the name may be sent.
          ...categoryPushRef(newIncome.categoryId, category),
          date: newIncome.date instanceof Date ? newIncome.date.toISOString() : newIncome.date,
          source: newIncome.source,
          tagIds: tagIds?.length ? tagIds : undefined,
          projectId: projectId || undefined,
          isDebt: newIncome.isDebt || undefined,
          isDebtRepayment: newIncome.isDebtRepayment || undefined,
          debtContactName: encPayload.debtContactName,
          debtDueDate: newIncome.debtDueDate instanceof Date ? newIncome.debtDueDate.toISOString() : newIncome.debtDueDate,
          relatedDebtExpenseId: newIncome.relatedDebtExpenseId,
          encryptedPayload,
          encryptionKeyVersion,
        } as any, { accountId });
      }).then(() => {
        forgetUnsentCreate(id);
        // Edited or deleted meanwhile: that change has not been sent, the row stays pending.
        if (changedDuringPush(newIncome, [newIncome], get().incomes)) return;
        set((state) => ({
          incomes: state.incomes.map((i) =>
            i.id === id ? { ...i, syncStatus: 'synced' as SyncStatus } : i
          ),
        }));
        updateIncomeInDb(id, {}, new Date(), 'synced').catch(() => {});
      }).catch((e) =>
        // Expected when offline — the row stays 'pending' and syncPendingIncomes
        // retries on reconnect. warn (not error) so RN LogBox doesn't red-screen.
        console.warn('Income sync deferred (offline?):', e),
      );

      // Fire-and-forget gamification check
      try { useGamificationStore.getState().checkAchievements(); } catch {}

      return newIncome;
    },

    updateIncome: (id, updates) => {
      const wasSynced = get().incomes.find((i) => i.id === id)?.syncStatus === 'synced';
      set((state) => ({
        incomes: state.incomes.map((i) =>
          i.id === id
            ? {
                ...i,
                ...updates,
                updatedAt: new Date(),
                // Also a refused row: the correction may be what the server wanted.
                syncStatus: 'pending' as SyncStatus,
              }
            : i
        ),
      }));

      const updatedIncome = get().incomes.find((i) => i.id === id);
      if (updatedIncome) {
        updateIncomeInDb(
          id,
          updates,
          updatedIncome.updatedAt,
          updatedIncome.syncStatus,
        ).catch((e) =>
          console.error('Failed to update income in SQLite:', e),
        );

        // Child costs: an 800+ mark travels as the child's server reference.
        const toServer =
          updates.childBenefitChildId !== undefined
            ? serverChildRef(updatedIncome.accountId, updates.childBenefitChildId ?? null).then(
                (childBenefitChildId) => ({ ...updates, childBenefitChildId }),
              )
            : Promise.resolve(updates);
        toServer
          .then((payload) =>
            sendUpdate('income', payload, updatedIncome, updatedIncome.accountId, (body) =>
              api.updateIncome(id, body),
            ),
          )
          .then(() => {
            // Only this edit was unsent, and the server has it now.
            if (!wasSynced || changedDuringPush(updatedIncome, [updatedIncome], get().incomes)) return;
            set((state) => ({
              incomes: state.incomes.map((i) => (i.id === id ? { ...i, syncStatus: 'synced' as SyncStatus } : i)),
            }));
            updateIncomeInDb(id, {}, new Date(), 'synced').catch(() => {});
          })
          .catch((e) =>
            // Expected offline; local SQLite already updated + marked pending.
            console.warn('Income update sync deferred (offline?):', e),
          );
      }
    },

    bulkUpdateIncomes: async (ids, patch, options) => {
      const { incomes } = get();
      const now = new Date();
      const sole = soleUnsentEdits(incomes, ids);
      const settle = (result: { updated: number; complete?: boolean } | undefined) => {
        if (!result?.complete || result.updated !== ids.length) return;
        const sent = acknowledgeBulk(get().incomes, sole, now);
        if (sent.size === 0) return;
        set((state) => ({
          incomes: state.incomes.map((i) => (sent.has(i.id) ? { ...i, syncStatus: 'synced' as SyncStatus } : i)),
        }));
        for (const id of sent) {
          updateIncomeInDb(id, {}, new Date(), 'synced').catch((e) =>
            console.warn('Could not mark a bulk-edited income as sent:', e),
          );
        }
      };

      set({
        incomes: incomes.map((i) =>
          ids.includes(i.id)
            ? {
                ...i,
                categoryId: patch.categoryId ?? undefined,
                updatedAt: now,
                syncStatus: 'pending' as SyncStatus,
              }
            : i
        ),
      });

      const accountId = useAccountStore.getState().currentAccountId;
      if (!accountId) return;

      const updates: Record<string, any> = { categoryId: patch.categoryId };
      for (const id of ids) {
        await updateIncomeInDb(id, updates, now, 'pending');
      }

      // Default: fire-and-forget, same as every other optimistic write in this
      // store. `awaitServer` is opt-in for a caller (the categorize review)
      // that needs to know a server failure happened before it tells the user
      // "done" — on web there is no SQLite to fall back on, so a lost write is
      // otherwise invisible until the next reload. Mirrors
      // `expenseStore.bulkUpdateExpenses`.
      if (options?.awaitServer) {
        settle(await api.bulkUpdateIncomes({ ids, categoryId: patch.categoryId }));
      } else {
        api.bulkUpdateIncomes({ ids, categoryId: patch.categoryId }).then(settle).catch((e: any) =>
          console.warn('[incomeStore] bulkUpdate server error:', e?.message || e)
        );
      }
    },

    deleteIncome: (id) => {
      if (!useAccountStore.getState().canEdit()) return;

      set((state) => ({
        incomes: state.incomes.filter((i) => i.id !== id),
      }));

      softDeleteIncomeInDb(id, new Date()).catch((e) =>
        console.error('Failed to soft-delete income in SQLite:', e),
      );
      const accountId = useAccountStore.getState().currentAccountId;
      rememberWebDelete('income', accountId, id);
      forgetUnsentCreate(id);

      // Acknowledged → the soft-deleted row is done. Otherwise it stays `pending`
      // and syncPendingIncomes resends it (ABA-754).
      api
        .deleteIncome(id)
        .then(() => {
          settleWebDelete('income', accountId, id);
          return markIncomeDeleteSynced(id);
        })
        .catch((e) => console.warn('Income delete sync deferred (offline?):', e));
    },

    setFilters: (filters) =>
      set((state) => ({
        filters: { ...state.filters, ...filters },
      })),

    syncPendingIncomes: async (opts) => {
      const inStore = get().incomes;
      const pending = [
        ...inStore.filter(
          (i) => (i.syncStatus === 'pending' || (opts?.retryRefused && i.syncStatus === 'error')) && !i.isDeleted,
        ),
        ...(await unsentOutsideStore(inStore, (before) => loadUnsentIncomes(before, opts?.retryRefused))),
      ].filter((i) => !isTransferIncomeId(i.id));

      for (const income of pending) {
        let status: 'synced' | 'error' = 'synced';
        try {
          const tags = await getTagsForIncome(income.id);
          const kept = income.serverId ? {} : unsentCreateOf(income.id);
          const tagIds = tags.length > 0 ? tags.map((t) => t.id) : kept.tagIds ?? [];
          const { payload: encPayload, encryptedPayload, encryptionKeyVersion } = await maybeEncrypt('income', await withSealedValues('income', {
            description: income.description,
            notes: income.notes,
            amount: income.amount,
            debtContactName: income.debtContactName,
          }, income.id, income.accountId, false, { background: true }), income.accountId, { background: true });
          const categoryRef = categoryPushRef(
            income.categoryId,
            income.categoryId ? await getCategoryFromDb(income.categoryId) : null,
          );

          const childBenefitChildId = await serverChildRef(income.accountId, income.childBenefitChildId ?? null);
          // On a row the server already has, an empty field was cleared (see expenseSync.ts).
          const orCleared = <T,>(v: T | null | undefined): T | null | undefined =>
            v ?? (income.serverId && !encryptedPayload ? null : undefined);
          await api.createIncome({
            localId: income.localId || income.id,
            amount: encPayload.amount,
            currencyCode: income.currencyCode,
            description: orCleared(encPayload.description),
            notes: orCleared(encPayload.notes),
            ...categoryRef,
            source: income.source,
            date: income.date instanceof Date ? income.date.toISOString() : String(income.date),
            tagIds: tagIds.length ? tagIds : undefined,
            projectId: kept.projectId,
            isDebt: income.isDebt || undefined,
            isDebtRepayment: income.isDebtRepayment || undefined,
            debtContactName: encPayload.debtContactName || undefined,
            debtDueDate: income.debtDueDate ? (income.debtDueDate instanceof Date ? income.debtDueDate.toISOString() : String(income.debtDueDate)) : undefined,
            relatedDebtExpenseId: income.relatedDebtExpenseId || undefined,
            // Child costs (800+): a mark is re-sent; a missing one is NOT sent as a
            // clear — this retry covers every pending row, including ones pending for
            // an unrelated edit, and must not wipe a mark another device made. An
            // online unmark goes through updateIncome's own request.
            childBenefitChildId: childBenefitChildId ?? undefined,
            encryptedPayload,
            encryptionKeyVersion,
          } as any, { accountId: income.accountId });
          forgetUnsentCreate(income.id);
        } catch (e) {
          // Only an acknowledged push marks the row synced (ABA-754, as ABA-749 did for
          // expenses): marking it on any error meant an income whose create failed was
          // never retried and never reached the server. A 4xx refusal becomes `error`:
          // shown by the sync chip, resent by "Sync now". Marked synced, it was deleted
          // by the next pull, the server not having it (ABA-1102).
          if (isRetriableSyncError(e)) {
            console.warn('[incomeStore] income push deferred (offline?):', e instanceof Error ? e.message : String(e));
            continue;
          }
          console.warn('[incomeStore] income push refused by the server:', e instanceof Error ? e.message : String(e));
          status = 'error';
        }
        // Edited or deleted while this push was in flight: that change still has to go.
        if (changedDuringPush(income, inStore, get().incomes)) continue;
        set((state) => ({
          incomes: state.incomes.map((i) =>
            i.id === income.id ? { ...i, syncStatus: status as SyncStatus } : i
          ),
        }));
        await updateIncomeInDb(income.id, {}, new Date(), status).catch(() => {});
      }

      // After the creates: a delete of a row whose create is still in flight must not
      // reach the server first.
      try {
        await syncPendingIncomeDeletes();
      } catch (e) {
        console.warn('[incomeStore] pending deletes not sent:', e instanceof Error ? e.message : String(e));
      }
    },

    reset: () => {
      // Forget "we synced this account recently" as well. Same reason as
      // `resetExpenseSyncThrottle`: the throttle lives in module scope and
      // survived a sign-out, while the login path empties both this store and
      // the local DB — so the first pull after re-login was skipped and the
      // account looked as if it had no income at all.
      _lastIncomesSyncAt = 0;
      _lastIncomesSyncedAccountId = null;
      clearUnsentCreates();
      set({ incomes: [], isLoading: false, error: null, lastPullAt: null, lastPullAccountId: null, totalThisMonth: 0, incomeTotalsByCurrency: {} });
    },

    getFilteredIncomes: () => {
      const { incomes, filters } = get();
      let filtered = incomes.filter((i) => !i.isDeleted);

      const now = new Date();
      if (filters.dateRange === 'custom' && filters.customMonth != null && filters.customYear != null) {
        const startDate = new Date(filters.customYear, filters.customMonth, 1);
        const endDate = new Date(filters.customYear, filters.customMonth + 1, 0, 23, 59, 59, 999);
        filtered = filtered.filter((i) => {
          const d = new Date(i.date);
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
        filtered = filtered.filter((i) => {
          const d = new Date(i.date);
          return d >= startDate && d <= endDate;
        });
      }

      if (filters.categoryId === UNCATEGORIZED_CATEGORY_FILTER) {
        // "Without category" — mirrors the expense list exactly, including a
        // row whose category id this device cannot resolve, which the UI
        // already labels as uncategorized. See `countsAsUncategorized`.
        const catState = useCategoryStore.getState();
        const resolution = {
          isInitialized: catState.isInitialized,
          hasCategories: catState.categories.length > 0,
          resolve: (id: string) => catState.getCategoryById(id),
        };
        filtered = filtered.filter((i) => countsAsUncategorized(i.categoryId, resolution));
      } else if (filters.categoryId) {
        filtered = filtered.filter((i) => i.categoryId === filters.categoryId);
      }

      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (i) =>
            i.description?.toLowerCase().includes(query) ||
            i.notes?.toLowerCase().includes(query)
        );
      }

      return filtered.sort(compareTransactionsNewestFirst);
    },
  }))
);

// Auto-recompute totals whenever incomes change
/** Exported so a screen can recompute when the financial month moves (ABA-778). */
export function recomputeIncomeTotals(incomes: Income[] = useIncomeStore.getState().incomes) {
  const incomeTotalsByCurrency = computeIncomeTotalsByCurrency(incomes);
  const totalThisMonth = Object.values(incomeTotalsByCurrency).reduce((sum, v) => sum + v, 0);
  useIncomeStore.setState({ totalThisMonth, incomeTotalsByCurrency });
}

useIncomeStore.subscribe(
  (s) => s.incomes,
  (incomes) => recomputeIncomeTotals(incomes),
);
