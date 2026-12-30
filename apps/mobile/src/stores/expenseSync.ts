import { isHiddenExpense } from '@/features/expenses/privateExpense';
/**
 * expenseSync.ts — server pull/merge and pending-sync logic extracted from
 * expenseStore.ts. Functions accept Zustand's (set, get) as params so they
 * share store state without a circular import.
 */
import { lineDiscountOf } from '@/features/expenses/itemDiscount';
import { Platform } from 'react-native';
import type { Expense, ExpenseItem, ExpenseCategorySplit, SyncStatus, Currency, PaymentMethod } from '@budget/shared-types';
import { setLastSyncTime } from '@/db/syncMetadataRepository';
import { withTransaction } from '@/db/client';
import {
  loadAllExpenses,
  upsertExpense,
  scrubHiddenExpense,
  softDeleteExpenseInDb,
  updateExpenseInDb,
  setExpenseServerId,
  getReceiptImageFromDb,
  loadPendingExpenseDeleteIds,
  loadExpenseSyncState,
  loadUnsentExpenses,
  markExpenseDeleteSynced,
} from '@/db/expenseRepository';
import {
  loadItemsByExpenseId,
  setExpenseItemDetails,
  upsertExpenseItem,
} from '@/db/expenseItemRepository';
import { insertExpenseTag, getTagsForExpense } from '@/db/tagRepository';
import {
  addExpenseToProject,
  getProjectIdForExpense,
  getAllProjectExpenseMappings,
  upsertProject,
  getProjectById,
} from '@/db/projectRepository';
import { mapServerSplits } from '@/features/receipt/serverSplits';
import { buildReceiptImageFields } from '@/features/receipt/receiptParts';
import { readReceiptPartsStrict } from '@/db/receiptPartsRepository';
import { getSplitsForExpenses, replaceSplitsForExpense } from '@/db/splitRepository';
import { upsertCategory } from '@/db/categoryRepository';
import { api } from '@/services/api';
import { maybeEncrypt, maybeDecrypt } from '@/services/encryptionHelper';
import { noteReadable } from '@/services/readableRows';
import { getPendingEntityIds } from '@/db/entityQueueRepository';
import { drainEntityQueue } from './entityQueue';
import { encryptionSource, withSealedValues } from '@/services/encryptedWrite';
import { parseServerLocation } from '@/utils/location';
import { useAccountStore } from './accountStore';
import { FIRST_PUSH_MS, isRetriableSyncError as isRetriable, unsentOutsideStore } from './syncRetry';
import { changedDuringPush, protectedRowIds, settlePush, keepUnsentInMemory, truncatedBefore, type RowSyncState } from './pullProtection';
import { useCategoryStore } from './categoryStore';
import { useProjectStore } from './projectStore';
import { createAccountScopedInflight } from './accountScopedInflight';
import { getExpenseChildLinks } from '@/db/childRepository';
import { useChildStore } from './childStore';
import {
  collectServerChildIds,
  drainChildQueue,
  mapServerChildLines,
  mapServerLinks,
  mergeServerChildAttribution,
  type ServerExpenseAttribution,
} from './childSync';

// Minimal store-state shape the sync functions need from useExpenseStore
interface SyncableState {
  expenses: Expense[];
  isLoading: boolean;
  error: string | null;
  lastPullAt: number | null;
  lastPullAccountId: string | null;
}

type StoreSet = (
  updater:
    | Partial<SyncableState>
    | ((state: SyncableState) => Partial<SyncableState>),
) => void;
type StoreGet = () => SyncableState;

// Module-level guards — were in expenseStore.ts, belong with the sync logic.
const _loadExpensesInflight = createAccountScopedInflight();
let _lastExpensesSyncAt = 0;
let _lastExpensesSyncedAccountId: string | null = null;
const EXPENSES_SYNC_SKIP_WINDOW_MS = 30_000;

/**
 * Forget "we synced this account recently".
 *
 * Called from `expenseStore.reset()`, which is what every teardown path
 * (sign-out, account switch) already goes through — so a future teardown
 * cannot forget to clear this, the way logout used to.
 *
 * It has to be cleared, not just left to expire: the throttle lives in module
 * scope and survived a sign-out, while the login path emptied both the store
 * (`reset()`) and the local DB (`accountStore.initialize` -> `clearAllExpenses`).
 * Signing out and back in onto the same account inside the 30s window
 * therefore skipped the first pull and left the dashboard reporting `0
 * transactions` on an account with years of history.
 *
 * The in-flight promise is deliberately NOT touched: it carries its own
 * account guards, and dropping the reference would let a second pull run
 * beside it.
 */
/** Required lazily: a static import of authStore closes a cycle through the expense store. */
const currentUserId = (): string | undefined =>
  require('@/stores/authStore').useAuthStore.getState().user?.id;

export function resetExpenseSyncThrottle(): void {
  _lastExpensesSyncAt = 0;
  _lastExpensesSyncedAccountId = null;
}

/**
 * Bulk-attaches each expense's category splits (one chunked query via
 * `getSplitsForExpenses`, not one query per expense) as `expense.splits`,
 * mutating the array's elements in place — mirrors the projectId-attachment
 * loops immediately above each of this function's two call sites below.
 * `useCategoryAnalytics` groups by `splits` instead of `categoryId` when
 * present (receipt-category-autosplit) — without this hydration step the
 * in-memory expense list never carries splits and analytics can't reflect
 * them, even though they are correctly persisted server-side and in SQLite.
 */
async function attachSplits(list: Expense[]): Promise<void> {
  if (list.length === 0) return;
  const splitsByExpenseId = await getSplitsForExpenses(list.map((e) => e.id));
  for (const exp of list) {
    const splits = splitsByExpenseId.get(exp.id);
    if (splits && splits.length > 0) exp.splits = splits;
  }
}

/**
 * Child costs: attach each expense's whole-expense child links from SQLite as
 * `expense.expenseChildren` (local child ids), like `attachSplits`. Best
 * effort — a failure here must never fail the expense load.
 */
async function attachChildLinks(list: Expense[], accountId: string): Promise<void> {
  if (list.length === 0 || Platform.OS === 'web') return;
  try {
    const links = await getExpenseChildLinks(accountId);
    if (links.length === 0) return;
    const byExpense = new Map<string, Expense['expenseChildren']>();
    for (const l of links) {
      const arr = byExpense.get(l.expenseId) ?? [];
      arr.push(l);
      byExpense.set(l.expenseId, arr);
    }
    for (const exp of list) {
      const own = byExpense.get(exp.id);
      if (own) exp.expenseChildren = own;
    }
  } catch (e) {
    console.warn('Child links not attached:', e instanceof Error ? e.message : String(e));
  }
}

// ─── syncPendingExpenses ─────────────────────────────────────────────────────

/**
 * The receipt of a row the server has never acknowledged (no `serverId`): its
 * first push failed (offline), so the stored receipt image never arrived.
 * Resend it, and with it parts 2..N of a long receipt in the SAME create — the
 * API reads an image without parts as a one-image receipt and deletes stored
 * parts (`buildReceiptImageFields`). An acknowledged row is an edit retry and
 * carries no images, which leaves the server's receipt and parts untouched.
 * A PDF is resent too: the manual form can create an expense with one.
 * Any failed read (the image OR the parts) sends no image at all: part 1
 * without its parts would delete the parts on the server if the first push did
 * land. The row itself still syncs.
 */
async function unackedReceiptFields(expense: Expense) {
  if (expense.serverId) return {};
  try {
    const image = await getReceiptImageFromDb(expense.id);
    if (!image || !(image.mimeType.startsWith('image/') || image.mimeType === 'application/pdf')) return {};
    const parts = await readReceiptPartsStrict(expense.id);
    return buildReceiptImageFields(image.base64, parts, image.mimeType);
  } catch (e) {
    console.warn('[expenseSync] receipt not attached to the retry:', e instanceof Error ? e.message : String(e));
    return {};
  }
}

/**
 * The lines of a receipt the server has never acknowledged (no `serverId`): its
 * first push failed, so they never arrived (ABA-749). Same shape as
 * `addExpense`'s first push, the category addressed by name for the same reason.
 * The server writes them only when the row has none, so a retry whose first push
 * did land cannot double them. An acknowledged row is an edit retry: its lines
 * are managed through the item endpoints, never resent here.
 */
async function unackedItems(expense: Expense) {
  if (expense.serverId) return undefined;
  try {
    const items = (await loadItemsByExpenseId(expense.id)).filter((i) => !i.isDeleted);
    if (items.length === 0) return undefined;
    const categories = useCategoryStore.getState();
    const categoryRef = (id: string | null | undefined) =>
      id ? categories.getCategoryById?.(id)?.name || id : undefined;
    return items.map((item) => ({
      description: item.description,
      canonicalName: item.canonicalName,
      quantity: Math.max(0, item.quantity ?? 1),
      unitPrice: Math.max(0, item.unitPrice ?? 0),
      totalPrice: Math.max(0, item.totalPrice ?? 0),
      ...(lineDiscountOf(item) != null ? { lineDiscount: lineDiscountOf(item)! } : {}),
      sortOrder: item.sortOrder,
      categoryId: categoryRef(item.categoryId),
    }));
  } catch (e) {
    console.warn('[expenseSync] receipt lines not attached to the retry:', e instanceof Error ? e.message : String(e));
    return undefined;
  }
}

/**
 * Deletes made while the server was unreachable (ABA-749). `deleteExpense` used
 * to send one fire-and-forget request, so an offline delete was lost and the
 * next pull brought the expense back. The soft-deleted row stays `pending` in
 * SQLite until the server confirms; a 404 means the server no longer has it,
 * which is the same outcome.
 */
const PENDING_DELETES_PER_SYNC = 20;

export async function syncPendingExpenseDeletes(): Promise<void> {
  if (Platform.OS === 'web') return; // no local store to remember a delete in
  const accountId = useAccountStore.getState().currentAccountId;
  if (!accountId) return;
  // Bounded per pass, newest first: an install from before ABA-749 holds every
  // delete it ever made as pending, and one sync must not fire them all at the API.
  const ids = await loadPendingExpenseDeleteIds(accountId, PENDING_DELETES_PER_SYNC);
  for (const id of ids) {
    try {
      await api.deleteExpense(id, { accountId });
    } catch (e) {
      if ((e as { status?: unknown } | null)?.status !== 404) {
        console.warn('[expenseSync] expense delete still pending:', e instanceof Error ? e.message : String(e));
        continue;
      }
    }
    await markExpenseDeleteSynced(id).catch(() => undefined);
  }
}

export async function syncPendingExpenses(
  _set: StoreSet,
  get: StoreGet,
  /** Also resend rows the server refused before: only when the user asked for a sync. */
  opts?: { retryRefused?: boolean },
): Promise<void> {
  // Tags and projects first: a pending expense may name one the server does not have yet.
  const currentAccountId = useAccountStore.getState().currentAccountId;
  if (currentAccountId) await drainEntityQueue(currentAccountId);

  const inStore = get().expenses;
  const pending = [
    ...inStore.filter(
      (e) => (e.syncStatus === 'pending' || (opts?.retryRefused && e.syncStatus === 'error')) && !e.isDeleted,
    ),
    ...(await unsentOutsideStore(inStore, (before) => loadUnsentExpenses(before, opts?.retryRefused))),
  ];

  for (const expense of pending) {
    let status: 'synced' | 'error' = 'synced';
    try {
      const localTags = await getTagsForExpense(expense.id);
      const localProjectId = await getProjectIdForExpense(expense.id);
      const receiptFields = await unackedReceiptFields(expense);
      const items = await unackedItems(expense);

      const { payload: encPayload, encryptedPayload, encryptionKeyVersion } =
        await maybeEncrypt(
          'expense',
          await withSealedValues(
            'expense',
            {
              description: expense.description,
              notes: expense.notes,
              merchant: expense.merchant,
              debtContactName: expense.debtContactName,
              amount: expense.amount,
              discountAmount: expense.discountAmount,
              locationName: expense.location?.name,
              locationLat: expense.location?.lat,
              locationLng: expense.location?.lng,
            },
            expense.id,
            expense.accountId,
            false,
            { background: true },
          ),
          expense.accountId,
          { background: true },
        );

      // On a row the server already has, an empty field was cleared: `undefined` would leave the old
      // value there, and the next pull would bring it back. Encrypted values travel in the payload.
      const orCleared = <T,>(v: T | null | undefined): T | null | undefined =>
        v ?? (expense.serverId && !encryptedPayload ? null : undefined);

      const created = await api.createExpense({
        localId: expense.localId || expense.id,
        amount: encPayload.amount,
        discountAmount: encPayload.discountAmount,
        // Deliberately NOT through encPayload: depositAmount is in neither
        // ENCRYPTION_FIELDS tier and is not fed to maybeEncrypt, so a tier-2
        // account stores its deposit in clear. Known gap — see CLAUDE.md.
        depositAmount: expense.depositAmount,
        tipAmount: expense.tipAmount,
        currencyCode: expense.currencyCode,
        description: orCleared(encPayload.description),
        notes: orCleared(encPayload.notes),
        merchant: orCleared(encPayload.merchant),
        // For E2EE accounts the encrypted plaintext comes back zeroed (numbers) /
        // nulled (strings) — use encPayload values directly, never fall back to the
        // plaintext name (that would leak an encrypted field).
        location: expense.location
          ? {
              lat: (encPayload.locationLat as number | undefined) ?? expense.location.lat,
              lng: (encPayload.locationLng as number | undefined) ?? expense.location.lng,
              name: (encPayload.locationName as string | null | undefined) ?? undefined,
            }
          : orCleared(undefined),
        categoryId: expense.categoryId || undefined,
        tagIds: localTags.length > 0 ? localTags.map((t) => t.id) : undefined,
        projectId: localProjectId || undefined,
        date:
          expense.date instanceof Date
            ? expense.date.toISOString()
            : String(expense.date),
        time: orCleared(expense.time),
        source: expense.source,
        worthIt: orCleared(expense.worthIt),
        paymentMethod: orCleared(expense.paymentMethod),
        paymentCard: orCleared(expense.paymentCard),
        isCleared: expense.isCleared ?? undefined,
        paidByUserId: expense.paidByUserId ?? undefined,
        isPrivate: expense.isPrivate,
        privateUntil: expense.privateUntil,
        isDebt: expense.isDebt || undefined,
        isDebtRepayment: expense.isDebtRepayment || undefined,
        debtContactName: encPayload.debtContactName,
        debtDueDate: expense.debtDueDate
          ? expense.debtDueDate instanceof Date
            ? expense.debtDueDate.toISOString()
            : String(expense.debtDueDate)
          : undefined,
        relatedDebtIncomeId: expense.relatedDebtIncomeId || undefined,
        // ABA-615: this create-upsert is also the retry path for an EDIT made
        // while offline (updateExpense flips syncStatus back to 'pending' on
        // an already-synced row). Without these, the upsert's update: branch
        // falls back to `dto.isRecurring ?? false` server-side and silently
        // un-recurs a series the user just started — the create-path's own
        // first push (addExpense, above in this file's sibling) already
        // carries these three; this retry path was missing them.
        isRecurring: expense.isRecurring || undefined,
        recurringId: expense.recurringId,
        recurringPeriod: expense.recurringPeriod,
        recurringEndsOn: expense.recurringEndsOn ?? undefined,
        ...receiptFields,
        ...(items ? { items } : {}),
        encryptedPayload,
        encryptionKeyVersion,
      } as any, { accountId: expense.accountId });
      // Capture the server PK so alert / push deep-links can resolve this row before
      // the next pull backfills it (same reason as addExpense).
      const serverPk = (created as any)?.id;
      if (serverPk && serverPk !== expense.id) {
        _set((state) => ({
          expenses: state.expenses.map((e) =>
            e.id === expense.id ? { ...e, serverId: serverPk } : e,
          ),
        }));
        await setExpenseServerId(expense.id, serverPk);
      }
    } catch (e) {
      // Only an acknowledged push marks the row synced (ABA-749): marking it on any
      // error meant an expense whose create failed was never retried and never
      // reached the server. A refusal (4xx) will not change on a silent retry, so the
      // row becomes `error`: the sync chip shows it and "Sync now" resends it. Marking
      // it synced made the next pull delete it, the server not having it (ABA-1102).
      if (isRetriable(e)) {
        console.warn('[expenseSync] expense push deferred (offline?):', e instanceof Error ? e.message : String(e));
        continue;
      }
      console.warn('[expenseSync] expense push refused by the server:', e instanceof Error ? e.message : String(e));
      status = 'error';
    }
    // Edited or deleted while this push was in flight: that change still has to go.
    if (changedDuringPush(expense, inStore, get().expenses)) continue;
    _set((state) => ({
      expenses: state.expenses.map((e) =>
        e.id === expense.id ? { ...e, syncStatus: status as SyncStatus } : e,
      ),
    }));
    await updateExpenseInDb(expense.id, {}, new Date(), status).catch(() => {});
  }

  // After the creates: a delete of a row whose create is still in flight must not
  // reach the server first.
  try {
    await syncPendingExpenseDeletes();
  } catch (e) {
    console.warn('[expenseSync] pending deletes not sent:', e instanceof Error ? e.message : String(e));
  }
}

// ─── pullAndMergeExpenses ────────────────────────────────────────────────────

export function pullAndMergeExpenses(
  set: StoreSet,
  get: StoreGet,
  opts?: { force?: boolean },
): Promise<void> {
  // Re-entry guard: coalesce concurrent callers (DatabaseProvider, authStore,
  // tab useEffects all call this in parallel on cold start) — per account, so
  // a call made right after an account switch is not handed the previous
  // account's run (see accountScopedInflight.ts).
  return _loadExpensesInflight(useAccountStore.getState().currentAccountId, () =>
    _doPullAndMerge(set, get, opts),
  );
}

/** The account's sync markers; when they cannot be read, those of the rows already loaded. */
async function readSyncState(accountId: string, loaded: Expense[]): Promise<RowSyncState[]> {
  if (Platform.OS === 'web') return [];
  try {
    return await loadExpenseSyncState(accountId);
  } catch (e) {
    console.warn('[expenseSync] sync state unreadable:', e instanceof Error ? e.message : String(e));
    return loaded.map((r) => ({ id: r.id, syncStatus: r.syncStatus, updatedAt: new Date(r.updatedAt).getTime() }));
  }
}

async function _doPullAndMerge(
  set: StoreSet,
  get: StoreGet,
  opts?: { force?: boolean },
): Promise<void> {
  set({ isLoading: true, error: null });
  try {
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) {
      set({ expenses: [], isLoading: false });
      return;
    }

    // The pull stamp is per account: a load for another account voids it until this account's
    // own pull succeeds (see `incomeStore.lastPullAccountId`).
    if (get().lastPullAccountId !== accountId) set({ lastPullAt: null, lastPullAccountId: null });

    // 1. Show local data immediately
    const localExpenses = await loadAllExpenses(accountId);
    if (useAccountStore.getState().currentAccountId !== accountId) return;

    // Populate projectId from project_expenses join table
    const projectMappings = await getAllProjectExpenseMappings(accountId);
    const expenseProjectMap = new Map<string, string>();
    for (const m of projectMappings) expenseProjectMap.set(m.expenseId, m.projectId);
    for (const exp of localExpenses) {
      const pid = expenseProjectMap.get(exp.id);
      if (pid) exp.projectId = pid;
    }
    await attachSplits(localExpenses);
    await attachChildLinks(localExpenses, accountId);

    // On web SQLite is a no-op mock so localExpenses is always empty.
    // Only clobber when we have data, or when the in-memory rows belong to a
    // different account (so account-switch still clears).
    const inMemorySameAccount =
      get().expenses.length === 0 ||
      get().expenses[0].accountId === accountId;
    if (
      Platform.OS !== 'web' ||
      localExpenses.length > 0 ||
      !inMemorySameAccount
    ) {
      set({ expenses: localExpenses, isLoading: false });
    } else {
      set({ isLoading: false });
    }

    // Skip server-pull if we synced recently (unless forced).
    const msSinceLastSync = Date.now() - _lastExpensesSyncAt;
    const recent =
      _lastExpensesSyncedAccountId === accountId &&
      msSinceLastSync < EXPENSES_SYNC_SKIP_WINDOW_MS;
    // On web the in-memory rows are the only copy, and a load for another account wiped them
    // along with this account's stamp — so skip only while the stamp is still ours.
    const stampIsOurs = Platform.OS !== 'web' || get().lastPullAccountId === accountId;
    if (recent && !opts?.force && stampIsOurs) return;

    // 2. Sync pending local → server
    //    Awaited (bounded): a list requested beside the push still held the old values.
    await settlePush(
      syncPendingExpenses(set, get, { retryRefused: opts?.force }),
      () => useAccountStore.getState().currentAccountId !== accountId,
    );
    if (useAccountStore.getState().currentAccountId !== accountId) return;
    const stateBefore = await readSyncState(accountId, localExpenses);

    // 3. Pull from server → local
    try {
      const serverResult = await api.getExpenses();
      if (useAccountStore.getState().currentAccountId !== accountId) return;
      // An edit or a delete the server has not acknowledged wins over the server's copy
      // (ABA-749 for deletes, ABA-1102 for edits).
      const unsent = protectedRowIds(stateBefore, await readSyncState(accountId, []));
      const serverExpenses = serverResult.data.filter(
        (se: any) => !unsent.has(se.clientId || se.id),
      );
      const cutOffAt = truncatedBefore(serverResult);

      // ── PHASE A: build local lookup + dedup category/project maps ──
      const localById = new Map<string, Expense>();
      for (const e of localExpenses) localById.set(e.id, e);

      const categoryUpserts = new Map<string, Parameters<typeof upsertCategory>[0]>();
      const projectUpserts = new Map<string, Parameters<typeof upsertProject>[0]>();

      for (const se of serverExpenses) {
        // An encrypted category or project is written by its own pull, which decrypts it.
        if (se.category && se.category.id && !(se.category as { encryptedPayload?: string | null }).encryptedPayload && !categoryUpserts.has(se.category.id)) {
          const c = se.category;
          const cn = new Date();
          categoryUpserts.set(c.id, {
            id: c.id,
            accountId: se.accountId,
            userId: c.userId ?? undefined,
            name: c.name,
            icon: c.icon ?? undefined,
            color: c.color ?? undefined,
            type: c.type || 'expense',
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
        if (Array.isArray(se.categorySplits)) {
          for (const ss of se.categorySplits) {
            if (ss.category && ss.category.id && !(ss.category as { encryptedPayload?: string | null }).encryptedPayload && !categoryUpserts.has(ss.category.id)) {
              const c = ss.category;
              const cn = new Date();
              categoryUpserts.set(c.id, {
                id: c.id,
                accountId: se.accountId,
                userId: c.userId ?? undefined,
                name: c.name,
                icon: c.icon ?? undefined,
                color: c.color ?? undefined,
                type: c.type || 'expense',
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
        }
        if (Array.isArray(se.projectExpenses)) {
          for (const pe of se.projectExpenses) {
            if (pe.project && pe.project.id && !(pe.project as { encryptedPayload?: string | null }).encryptedPayload && !projectUpserts.has(pe.project.id)) {
              const proj = pe.project;
              const pn = new Date();
              projectUpserts.set(proj.id, {
                id: proj.id,
                accountId: proj.accountId,
                localId: proj.clientId || proj.id,
                name: proj.name,
                description: proj.description ?? undefined,
                color: proj.color ?? undefined,
                icon: proj.icon ?? undefined,
                startDate: proj.startDate ? new Date(proj.startDate) : undefined,
                endDate: proj.endDate ? new Date(proj.endDate) : undefined,
                budget: proj.budget ?? undefined,
                currencyCode: (proj.currencyCode ?? undefined) as Currency | undefined,
                isArchived: proj.isArchived ?? false,
                createdAt: proj.createdAt ? new Date(proj.createdAt) : pn,
                updatedAt: proj.updatedAt ? new Date(proj.updatedAt) : pn,
                isDeleted: proj.isDeleted ?? false,
                syncStatus: 'synced' as SyncStatus,
                syncVersion: proj.syncVersion ?? 0,
              });
            }
          }
        }
      }

      // ── PHASE B: decrypt every server record in parallel ──
      const decryptedAll = await Promise.all(
        serverExpenses.map((se) => {
          const local = localById.get(se.clientId || se.id);
          return maybeDecrypt('expense', se, se.accountId, local && encryptionSource(local));
        }),
      );

      // ── PHASE C: build Expense objects (pure JS, no DB) ──
      const builtExpenses: Expense[] = serverExpenses.map((se, i) => {
        const expenseId = se.clientId || se.id;
        const serverCategoryId = se.categoryId ?? se.category?.id ?? undefined;
                const serverDeposit =
          se.depositAmount != null ? Number(se.depositAmount) : undefined;
        const serverTip = se.tipAmount != null ? Number(se.tipAmount) : undefined;
        const localExpense = localById.get(expenseId);
        const serverProjectId =
          se.projectExpenses &&
          Array.isArray(se.projectExpenses) &&
          se.projectExpenses.length > 0
            ? se.projectExpenses[0].projectId ?? se.projectExpenses[0].project?.id
            : undefined;
        const decrypted = decryptedAll[i];
        // From the decrypted row: the column of an encrypted discount holds 0.
        const serverDiscount =
          decrypted.discountAmount != null ? Number(decrypted.discountAmount) : undefined;
        // Somebody else's private row arrives stripped: no falling back to what was stored before.
        const hidden = !!se.isPrivate && isHiddenExpense(se, currentUserId());
        const kept = hidden ? undefined : localExpense;
        // The server already sends the category breakdown with the expense.
        // Carrying it here is what makes splits visible on web at all, where
        // SQLite is a no-op and `attachSplits` below can never find anything.
        // On native `attachSplits` still overwrites this whenever the local
        // table has rows, so an offline edit stays authoritative.
        const serverSplits = mapServerSplits((se as any).categorySplits, expenseId);
        return {
          id: expenseId,
          localId: expenseId,
          serverId: se.id,
          userId: decrypted.userId,
          accountId: decrypted.accountId,
          amount: Number(decrypted.amount),
          discountAmount: serverDiscount ?? kept?.discountAmount,
          depositAmount: serverDeposit ?? kept?.depositAmount,
          tipAmount: serverTip ?? kept?.tipAmount,
          splits: serverSplits ?? localExpense?.splits,
          currencyCode: decrypted.currencyCode,
          description: decrypted.description ?? undefined,
          notes: decrypted.notes ?? undefined,
          merchant: decrypted.merchant ?? kept?.merchant,
          categoryId: serverCategoryId || localExpense?.categoryId,
          date: new Date(decrypted.date),
          time: decrypted.time ?? undefined,
          location: parseServerLocation(decrypted),
          projectId: serverProjectId || kept?.projectId,
          source: decrypted.source || 'manual',
          isRecurring: decrypted.isRecurring || false,
          recurringId: decrypted.recurringId ?? undefined,
          recurringPeriod: decrypted.recurringPeriod ?? undefined,
          recurringEndsOn: decrypted.recurringEndsOn ? String(decrypted.recurringEndsOn).slice(0, 10) : null,
          isDebt: decrypted.isDebt || false,
          isDebtRepayment: decrypted.isDebtRepayment || false,
          isPlanned: decrypted.isPlanned || false,
          isSplitReceivable: decrypted.isSplitReceivable || false,
          userSubscriptionId: (decrypted as { userSubscriptionId?: string | null }).userSubscriptionId ?? null,
          // Both columns travel in the pull: `upsertExpense` writes them from this
          // object, so leaving them out reset every rating and every tick on each pull.
          worthIt:
            (decrypted as { worthIt?: boolean | null }).worthIt !== undefined
              ? (decrypted as { worthIt?: boolean | null }).worthIt ?? null
              : localExpense?.worthIt ?? null,
          isPrivate: !!se.isPrivate,
          privateUntil: se.privateUntil ? String(se.privateUntil).slice(0, 10) : null,
          isCleared:
            (decrypted as { isCleared?: boolean }).isCleared !== undefined
              ? !!(decrypted as { isCleared?: boolean }).isCleared
              : localExpense?.isCleared ?? false,
          paymentMethod:
            (decrypted as { paymentMethod?: PaymentMethod | null }).paymentMethod ?? kept?.paymentMethod ?? undefined,
          paymentCard:
            (decrypted as { paymentCard?: string | null }).paymentCard ?? kept?.paymentCard ?? undefined,
          debtContactName: decrypted.debtContactName ?? undefined,
          debtDueDate: decrypted.debtDueDate
            ? new Date(decrypted.debtDueDate)
            : undefined,
          relatedDebtIncomeId: decrypted.relatedDebtIncomeId ?? undefined,
          createdByUserName: se.createdByUserName ?? null,
          createdByApp: se.createdByApp ?? null,
          createdAt: new Date(decrypted.createdAt),
          updatedAt: new Date(decrypted.updatedAt),
          isDeleted: decrypted.isDeleted || false,
          syncStatus: 'synced' as SyncStatus,
          syncVersion: decrypted.syncVersion || 0,
        };
      });

      // ── PHASE D: single SQLite transaction for ALL writes ──
      const serverIdSet = new Set<string>(
        serverExpenses.map((se: any) => se.clientId || se.id),
      );
      const pendingProjects = await getPendingEntityIds('project');
      // Read again: a large encrypted account decrypts for seconds, long enough for an edit.
      const keep = protectedRowIds(stateBefore, await readSyncState(accountId, []));
      await withTransaction(async () => {
        for (const c of categoryUpserts.values()) {
          try { await upsertCategory(c); } catch { /* skip */ }
        }
        for (const p of projectUpserts.values()) {
          if (pendingProjects.has(p.id) || pendingProjects.has(p.localId)) continue;
          try {
            // Deleted here while this pull was in flight: the server's copy is older.
            if ((await getProjectById(p.id))?.isDeleted) continue;
            await upsertProject(p);
          } catch { /* skip */ }
        }
        for (const e of builtExpenses) {
          if (keep.has(e.id)) continue;
          await upsertExpense(e);
          if (e.isPrivate && isHiddenExpense(e, currentUserId())) await scrubHiddenExpense(e.id);
        }
        for (let i = 0; i < serverExpenses.length; i++) {
          const se = serverExpenses[i];
          const expense = builtExpenses[i];
          if (keep.has(expense.id)) continue;

          if (se.items && Array.isArray(se.items) && se.items.length > 0) {
            const localItems = await loadItemsByExpenseId(expense.id);
            if (localItems.length === 0) {
              const now = new Date();
              for (const si of se.items) {
                const item: ExpenseItem = {
                  id: si.id,
                  localId: si.id,
                  expenseId: expense.id,
                  description: si.description,
                  canonicalName: si.canonicalName ?? undefined,
                  quantity: si.quantity ?? 1,
                  unitPrice: Number(si.unitPrice ?? 0),
                  totalPrice: Number(si.totalPrice ?? 0),
                  sortOrder: si.sortOrder ?? 0,
                  // Child costs: the line's own discount and category, as the server holds them.
                  lineDiscount: si.lineDiscount != null ? Number(si.lineDiscount) : null,
                  categoryId: si.categoryId ?? null,
                  isDeleted: si.isDeleted || false,
                  syncStatus: 'synced' as SyncStatus,
                  syncVersion: si.syncVersion ?? 0,
                  createdAt: si.createdAt ? new Date(si.createdAt) : now,
                  updatedAt: si.updatedAt ? new Date(si.updatedAt) : now,
                };
                await upsertExpenseItem(item);
              }
            } else if (se.items.some((si: any) => !!si.childId)) {
              // Child costs: lines stored before the device kept a line's discount and
              // category get them from the server — only for line-attributed receipts,
              // the one place a line's discount changes a figure, so a pull of a large
              // account does not rewrite every line it holds.
              await setExpenseItemDetails(
                se.items.map((si: any) => ({
                  id: si.id,
                  lineDiscount: si.lineDiscount != null ? Number(si.lineDiscount) : null,
                  categoryId: si.categoryId ?? null,
                })),
              );
            }
          }

          // The server owns split integrity: it re-derives a receipt's split
          // from its line-item categories on every amount or item edit, and
          // rescales a hand-made one. So the local mirror is replaced outright
          // on every merge, including with an empty set.
          //
          // Inserting only when there were no local rows — the previous rule —
          // meant a split could never be corrected or removed on a device once
          // it had one, so a server-side correction never reached the screen the
          // user was looking at.
          if (se.categorySplits && Array.isArray(se.categorySplits)) {
            const now = new Date();
            await replaceSplitsForExpense(
              expense.id,
              se.categorySplits.map((ss: any) => ({
                id: ss.id,
                expenseId: expense.id,
                categoryId: ss.categoryId ?? ss.category?.id,
                amount: Number(ss.amount),
                percentage: Number(ss.percentage),
                notes: ss.notes ?? undefined,
                createdAt: ss.createdAt ? new Date(ss.createdAt) : now,
                updatedAt: ss.updatedAt ? new Date(ss.updatedAt) : now,
                isDeleted: ss.isDeleted || false,
                syncVersion: ss.syncVersion ?? 0,
              })),
            );
          }

          if (
            se.expenseTags &&
            Array.isArray(se.expenseTags) &&
            se.expenseTags.length > 0
          ) {
            const localTags = await getTagsForExpense(expense.id);
            if (localTags.length === 0) {
              const now = new Date();
              for (const et of se.expenseTags) {
                const tagId = et.tagId ?? et.tag?.id;
                if (!tagId) continue;
                try {
                  await insertExpenseTag({
                    id: et.id,
                    expenseId: expense.id,
                    tagId,
                    createdAt: et.createdAt ? new Date(et.createdAt) : now,
                    updatedAt: et.updatedAt ? new Date(et.updatedAt) : now,
                    isDeleted: et.isDeleted || false,
                    syncVersion: et.syncVersion ?? 0,
                  });
                } catch { /* duplicate */ }
              }
            }
          }

          if (
            se.projectExpenses &&
            Array.isArray(se.projectExpenses) &&
            se.projectExpenses.length > 0
          ) {
            const localProjectId = await getProjectIdForExpense(expense.id);
            if (!localProjectId) {
              const now = new Date();
              for (const pe of se.projectExpenses) {
                const projectId = pe.projectId ?? pe.project?.id;
                if (!projectId) continue;
                try {
                  await addExpenseToProject({
                    id: pe.id,
                    projectId,
                    expenseId: expense.id,
                    createdAt: pe.createdAt ? new Date(pe.createdAt) : now,
                    updatedAt: pe.updatedAt ? new Date(pe.updatedAt) : now,
                    isDeleted: pe.isDeleted || false,
                    syncVersion: pe.syncVersion ?? 0,
                  });
                } catch { /* duplicate */ }
              }
            }
          }
        }
        // Soft-delete locals that the server no longer returns
        for (const local of localExpenses) {
          if (local.syncStatus !== 'synced' || serverIdSet.has(local.id) || keep.has(local.id)) continue;
          // Past the end of a capped list: its absence says nothing.
          if (cutOffAt !== null && new Date(local.date).getTime() <= cutOffAt) continue;
          if (!local.serverId) {
            // `addExpense` stores the row as synced while its first push runs, so a row with no
            // server id was never acknowledged: the app was closed mid-push. Send it again.
            if (Date.now() - new Date(local.updatedAt).getTime() > FIRST_PUSH_MS) {
              await updateExpenseInDb(local.id, {}, new Date(local.updatedAt), 'pending');
            }
          } else {
            // Already gone on the server: nothing to resend.
            await softDeleteExpenseInDb(local.id, new Date(), 'synced');
          }
        }
      });

      // Child costs: the server's whole-expense links and line children, mapped
      // to local ids (server child PK -> local child id; the expense's local id
      // is clientId || id, as above). Only list reads carry `expenseChildren` —
      // create/update responses do not, so nothing else may write links from a
      // server response. Best effort: a failure must not fail the expense pull.
      try {
        const attribution: ServerExpenseAttribution[] = serverExpenses.map((se: any, i) => ({
          expenseId: builtExpenses[i].id,
          links: Array.isArray(se.expenseChildren) ? se.expenseChildren : undefined,
          items: Array.isArray(se.items) ? se.items : undefined,
        }));
        const childServerIds = collectServerChildIds(attribution);
        const childIdMap = childServerIds.length > 0
          ? await useChildStore.getState().resolveServerChildIds(childServerIds)
          : new Map<string, string>();
        if (useAccountStore.getState().currentAccountId !== accountId) return;
        attribution.forEach((a, i) => {
          const mapped = mapServerLinks(a.expenseId, a.links, childIdMap);
          if (mapped) builtExpenses[i].expenseChildren = mapped;
          // Web only reads this (native final rows come from SQLite): a line child marks the expense.
          if (a.items) {
            builtExpenses[i].hasLineChildren = a.items.some((it) => !!it.childId);
            // Web keeps the lines of a line-attributed expense for the Child costs screen.
            if (Platform.OS === 'web') {
              const lines = mapServerChildLines(a.expenseId, a.items, childIdMap);
              if (lines) builtExpenses[i].items = lines;
            }
          }
        });
        await mergeServerChildAttribution(accountId, attribution, childIdMap);
      } catch (e) {
        console.warn('Child attribution merge skipped:', e instanceof Error ? e.message : String(e));
      }

      // Reload from SQLite after merge
      const merged = await loadAllExpenses(accountId);
      if (useAccountStore.getState().currentAccountId !== accountId) return;

      const mergedMappings = await getAllProjectExpenseMappings(accountId);
      const mergedProjectMap = new Map<string, string>();
      for (const m of mergedMappings) mergedProjectMap.set(m.expenseId, m.projectId);
      for (const exp of merged) {
        const pid = mergedProjectMap.get(exp.id);
        if (pid) exp.projectId = pid;
      }
      await attachSplits(merged);
      await attachChildLinks(merged, accountId);

      // Web (no real SQLite): fall back to freshly-built server rows.
      // Its unsent rows live only in the store, so they are carried over.
      const finalExpenses =
        merged.length > 0
          ? merged
          : keepUnsentInMemory(
              builtExpenses.filter((e) => !e.isDeleted && !keep.has(e.id)),
              Platform.OS === 'web' ? get().expenses.filter((e) => e.accountId === accountId && !e.isDeleted) : [],
              (e) => e.syncStatus !== 'synced' || !e.serverId,
            );

      set({ expenses: finalExpenses, lastPullAt: Date.now(), lastPullAccountId: accountId });
      builtExpenses.forEach((e, i) => noteReadable('expense', e.id, decryptedAll[i]));
      setLastSyncTime(Date.now());
      _lastExpensesSyncAt = Date.now();
      _lastExpensesSyncedAccountId = accountId;
      // The server is reachable: replay queued child-cost changes (links and
      // lines need their expense on the server, which this cycle just pushed).
      void drainChildQueue(accountId);

      // Refresh category and project stores (awaited — fire-and-forget caused
      // background SQLite contention with the next hydrateTransactions cycle).
      await Promise.all([
        useCategoryStore.getState().loadCategories(),
        useProjectStore.getState().loadProjects(),
      ]);
    } catch (e) {
      // Server pull failed (offline?) — local data is still shown
      console.warn('Server pull skipped:', e);
    }
  } catch (e) {
    console.error('Failed to load expenses from SQLite:', e);
    set({ error: 'Failed to load expenses', isLoading: false });
  }
}
