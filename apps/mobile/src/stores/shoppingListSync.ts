/**
 * shoppingListSync.ts — server pull/merge and pending-sync logic for the
 * shopping-list feature. Mirrors expenseSync.ts's shape: pure exported merge
 * helper (unit-tested) + a pull-and-merge orchestrator that takes Zustand's
 * `set` so it shares store state without a circular import.
 *
 * Architecture note (see task-4 brief): the local SQLite row `id` for both
 * lists and items IS the `clientId`, permanently — the server resolves
 * lists/items by `OR:[{id},{clientId}]`, so this file never adopts/rewrites
 * a server-generated id onto a local row. `markShoppingListSynced`/
 * `markShoppingListItemSynced` are always called WITHOUT a serverId.
 */
import { Platform } from 'react-native';
import { pruneItemPhotos, readItemPhoto } from '@/features/shopping-list/itemPhotoFiles';
import { withTransaction } from '@/db/client';
import {
  getAllShoppingLists,
  upsertShoppingList,
  deleteShoppingList,
  getPendingShoppingLists,
  markShoppingListSynced,
  getShoppingListCreatedAtMap,
} from '@/db/shoppingListRepository';
import {
  getItemsForList,
  upsertShoppingListItem,
  softDeleteShoppingListItem,
  getPendingShoppingListItems,
  markShoppingListItemSynced,
  getShoppingListItemCreatedAtMap,
  getShoppingListItemPhotoKeys,
  markShoppingListItemPhotoPushed,
  dropShoppingListItemPhoto,
} from '@/db/shoppingListItemRepository';
import type { ShoppingList, ShoppingListItem } from '@budget/shared-types';
import { api } from '@/services/api';
import { useAccountStore } from './accountStore';

// Minimal store-state shape the sync functions need from useShoppingListStore
interface SyncableState {
  lists: ShoppingList[];
  isLoading: boolean;
  error: string | null;
  loadedAccountId: string | null;
}

type StoreSet = (
  updater:
    | Partial<SyncableState>
    | ((state: SyncableState) => Partial<SyncableState>),
) => void;

// ─── mergeServerLists (pure, tested) ────────────────────────────────────────

/**
 * Reconciles a local (SQLite) collection against the server's authoritative
 * collection, keyed by `clientId`.
 *
 * - `toUpsert` = every server row EXCEPT one whose local counterpart is still
 *   `syncStatus === 'pending'` (an unpushed local rename/archive/edit this
 *   cycle) — upserting the server's stale value there would overwrite the
 *   pending edit and falsely mark it synced, silently dropping it. A server
 *   row with no local counterpart (new elsewhere) is always upserted.
 * - `toTombstone` = local rows whose `syncStatus === 'synced'` AND whose
 *   `clientId` is absent from the server set — i.e. the server no longer has
 *   them (deleted elsewhere), so the local copy should be soft-deleted too.
 * - A local row with `syncStatus === 'pending'` is left untouched either way
 *   (it hasn't been pushed yet, so its absence from `server` proves nothing).
 *
 * Reused for both shopping lists and (per-list) shopping-list items — the
 * shape is identical, only the entity differs.
 */
export function mergeServerLists<
  TLocal extends { clientId: string; syncStatus?: string },
  TServer extends { clientId: string },
>(local: TLocal[], server: TServer[]): { toUpsert: TServer[]; toTombstone: string[] } {
  const serverClientIds = new Set(server.map((s) => s.clientId));
  const toTombstone = local
    .filter((l) => l.syncStatus === 'synced' && !serverClientIds.has(l.clientId))
    .map((l) => l.clientId);
  const localByClientId = new Map(local.map((l) => [l.clientId, l]));
  const toUpsert = server.filter((s) => {
    const loc = localByClientId.get(s.clientId);
    return !loc || loc.syncStatus !== 'pending';
  });
  return { toUpsert, toTombstone };
}

// ─── local helpers ───────────────────────────────────────────────────────────

async function loadLocalListsWithItems(
  accountId: string,
  includeArchived = false,
): Promise<ShoppingList[]> {
  const lists = await getAllShoppingLists(accountId, includeArchived);
  const withItems: ShoppingList[] = [];
  // Sequential (not Promise.all) — avoids contending on the single SQLite
  // connection, same convention as hydrateTransactions.ts.
  for (const list of lists) {
    const items = await getItemsForList(list.id);
    withItems.push({ ...list, items });
  }
  return withItems;
}

async function pushPendingLists(accountId: string): Promise<void> {
  const pending = await getPendingShoppingLists(accountId);
  for (const list of pending) {
    try {
      if (list.isDeleted) {
        await api.deleteList(list.clientId);
      } else {
        // createList is idempotent on (accountId, clientId) — for a list the
        // server already has, it returns the EXISTING row UNCHANGED. So an
        // offline rename/archive (which only bumps sync_status to 'pending'
        // on an already-synced row) would otherwise never reach the server.
        // Always follow up with updateList so field edits propagate too.
        await api.createList({ clientId: list.clientId, name: list.name });
        await api.updateList(list.clientId, {
          name: list.name,
          isArchived: list.isArchived,
          budgetCap: list.budgetCap ?? null,
        });
      }
      await markShoppingListSynced(list.id);
    } catch (e) {
      // Offline (or server error) — row stays 'pending' and retries next hydrate().
      console.warn('Shopping list push deferred (offline?):', e);
    }
  }
}

/** Statuses that would answer the same on every retry. */
const PHOTO_REFUSED = new Set([400, 409, 413]);

/**
 * Sends an item's photo, or its removal. Resolves false when it can never succeed (the photo is
 * then dropped locally, so the item itself keeps syncing); throws when it is worth a retry.
 * A 404 is final only right after the item's create was acknowledged (`itemOnServer`); before that
 * it just means the item itself has not been sent yet.
 */
export async function pushItemPhoto(
  itemId: string,
  photoKey: string | null,
  itemOnServer = false,
): Promise<boolean> {
  try {
    if (photoKey === null) {
      await api.deleteItemPhoto(itemId);
    } else {
      const imageBase64 = await readItemPhoto(photoKey);
      if (!imageBase64) {
        await dropShoppingListItemPhoto(itemId, photoKey);
        return false;
      }
      await api.setItemPhoto(itemId, { photoKey, imageBase64 });
    }
  } catch (e) {
    const status = (e as { status?: number }).status ?? 0;
    if (!PHOTO_REFUSED.has(status) && !(status === 404 && itemOnServer)) throw e;
    console.warn('Shopping list item photo refused:', e);
    await dropShoppingListItemPhoto(itemId, photoKey);
    return false;
  }
  await markShoppingListItemPhotoPushed(itemId, photoKey);
  return true;
}

async function pushPendingItems(accountId: string): Promise<void> {
  const pending = await getPendingShoppingListItems(accountId);
  for (const item of pending) {
    try {
      if (item.isDeleted) {
        await api.deleteItem(item.clientId);
      } else {
        // addItem's create DTO has no `isChecked` — if a pending-created item
        // was checked before it ever synced, follow up with an update so that
        // state isn't silently lost.
        await api.addItem(item.shoppingListId, {
          clientId: item.clientId,
          canonicalName: item.canonicalName,
          rawLabel: item.rawLabel,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          note: item.note ?? undefined,
          linkUrl: item.linkUrl ?? undefined,
        });
        // The create is idempotent on clientId: for a row that already exists
        // server-side (edited offline after its first sync) it returns the old
        // row and applies none of these fields. The follow-up update is what
        // actually lands an offline check / quantity / price / name / note edit.
        await api.updateItem(item.clientId, {
          // Only ever push a check, never an uncheck: an unchecked local row
          // must not overwrite a tick another member made in the meantime.
          isChecked: item.isChecked ? true : undefined,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          rawLabel: item.rawLabel,
          note: item.note,
          // Only a link edited here: this row may be pending for a tick, while another
          // member (or an assistant) has added a link since.
          linkUrl: item.linkPending ? item.linkUrl : undefined,
        });
        if (item.photoPending) await pushItemPhoto(item.id, item.photoKey, true);
      }
      await markShoppingListItemSynced(item.id);
    } catch (e) {
      console.warn('Shopping list item push deferred (offline?):', e);
    }
  }
}

// ─── pullAndMergeShoppingLists ───────────────────────────────────────────────

let _shoppingListSyncInflight: Promise<void> | null = null;

export function pullAndMergeShoppingLists(
  accountId: string,
  set: StoreSet,
): Promise<void> {
  // Re-entry guard: coalesce concurrent callers (hydrate() from a
  // useEffect + a useFocusEffect can both fire on the same tick).
  if (_shoppingListSyncInflight) return _shoppingListSyncInflight;

  _shoppingListSyncInflight = _doPullAndMerge(accountId, set);
  _shoppingListSyncInflight.finally(() => {
    _shoppingListSyncInflight = null;
  });
  return _shoppingListSyncInflight;
}

async function _doPullAndMerge(accountId: string, set: StoreSet): Promise<void> {
  set({ isLoading: true, error: null });
  try {
    // 1. Show local data immediately. Load the FULL local set (archived
    // included) for the merge context below, but only DISPLAY the
    // non-archived subset — the merge needs archived rows so a pending
    // local archive is protected from a stale server un-archive.
    const localLists = await loadLocalListsWithItems(accountId, true);
    if (useAccountStore.getState().currentAccountId !== accountId) return;
    // Native: this account's SQLite answer is a real answer (offline included), so it stamps the
    // lists as loaded. Web's SQLite is an always-empty mock that has just replaced the lists, so
    // the stamp is cleared here and only the server pull below sets it again — keeping it would
    // read another account's (or a wiped refetch's) stamp as "this account has no items".
    set({
      lists: localLists.filter((l) => !l.isArchived),
      isLoading: false,
      loadedAccountId: Platform.OS !== 'web' ? accountId : null,
    });

    // 2. Push pending local → server (lists first — items need their parent
    // list to exist server-side before addItem can resolve it).
    await pushPendingLists(accountId);
    await pushPendingItems(accountId);

    // 3. Pull from server → local
    let serverLists: ShoppingList[];
    try {
      serverLists = await api.getLists();
    } catch (e) {
      // Offline — local data (already set above) stays displayed.
      console.warn('Shopping list server pull skipped (offline?):', e);
      // Web has no local copy: without this the screen would say the account has no lists.
      if (Platform.OS === 'web' && useAccountStore.getState().currentAccountId === accountId) {
        set({ error: 'Failed to load shopping lists' });
      }
      return;
    }
    if (useAccountStore.getState().currentAccountId !== accountId) return;

    // Re-query pending sets *after* the push so the merge below reflects the
    // real, current SQLite state (rows that just synced are no longer pending).
    const [stillPendingLists, stillPendingItems] = await Promise.all([
      getPendingShoppingLists(accountId),
      getPendingShoppingListItems(accountId),
    ]);
    const pendingListClientIds = new Set(stillPendingLists.map((l) => l.clientId));
    const pendingItemClientIds = new Set(stillPendingItems.map((i) => i.clientId));

    const localListsForMerge = localLists.map((l) => ({
      clientId: l.clientId,
      syncStatus: pendingListClientIds.has(l.clientId) ? 'pending' : 'synced',
    }));
    const listMerge = mergeServerLists(localListsForMerge, serverLists);

    // Local items indexed by parent list clientId (captured pre-push — item
    // *content* doesn't change during push, only sync_status).
    const localItemsByList = new Map<string, ShoppingListItem[]>();
    for (const l of localLists) localItemsByList.set(l.clientId, l.items);

    // clientId -> original local createdAt (ms), so the upserts below don't
    // re-stamp createdAt on every merge for a row we've already seen.
    const [listCreatedAtMap, itemCreatedAtMap] = await Promise.all([
      getShoppingListCreatedAtMap(accountId),
      getShoppingListItemCreatedAtMap(accountId),
    ]);

    // 4. Merge inside a single transaction
    await withTransaction(async () => {
      for (const sl of listMerge.toUpsert) {
        const now = new Date();
        const existingListCreatedAt = listCreatedAtMap.get(sl.clientId);
        await upsertShoppingList({
          id: sl.clientId,
          accountId,
          clientId: sl.clientId,
          name: sl.name,
          isDefault: sl.isDefault,
          isArchived: sl.isArchived,
          sortOrder: sl.sortOrder,
          createdByUserId: sl.createdByUserId,
          budgetCap: sl.budgetCap ?? null,
          items: [],
          isDeleted: false,
          syncStatus: 'synced',
          syncVersion: 0,
          createdAt:
            existingListCreatedAt !== undefined ? new Date(existingListCreatedAt) : now,
          updatedAt: now,
        });

        const localItemsForMerge = (localItemsByList.get(sl.clientId) ?? []).map((it) => ({
          clientId: it.clientId,
          syncStatus: pendingItemClientIds.has(it.clientId) ? 'pending' : 'synced',
        }));
        // sl.items are the nested items GET /shopping-list returns for this list.
        const itemMerge = mergeServerLists(localItemsForMerge, sl.items);

        for (const si of itemMerge.toUpsert) {
          const inow = new Date();
          const existingItemCreatedAt = itemCreatedAtMap.get(si.clientId);
          await upsertShoppingListItem({
            id: si.clientId,
            accountId,
            // IGNORE si.shoppingListId (the item payload's own value) — use
            // the PARENT list's clientId from this iteration's context so the
            // local FK stays clientId-consistent.
            shoppingListId: sl.clientId,
            clientId: si.clientId,
            canonicalName: si.canonicalName,
            rawLabel: si.rawLabel,
            quantity: si.quantity,
            unitPrice: si.unitPrice ?? null,
            note: si.note,
            linkUrl: si.linkUrl ?? null,
            photoKey: si.photoKey ?? null,
            photoPending: false,
            linkPending: false,
            isChecked: si.isChecked,
            addedByUserId: si.addedByUserId,
            sortOrder: si.sortOrder,
            isDeleted: false,
            syncStatus: 'synced',
            syncVersion: 0,
            createdAt:
              existingItemCreatedAt !== undefined ? new Date(existingItemCreatedAt) : inow,
            updatedAt: inow,
          });
        }
        for (const tombId of itemMerge.toTombstone) {
          await softDeleteShoppingListItem(tombId);
        }
      }

      // Lists the server no longer has (synced locally, absent from server)
      // → tombstone, cascading their local items too (mirrors the server's
      // own deleteList transaction, which soft-deletes child items).
      for (const tombId of listMerge.toTombstone) {
        const orphanItems = localItemsByList.get(tombId) ?? [];
        for (const oi of orphanItems) {
          await softDeleteShoppingListItem(oi.clientId);
        }
        await deleteShoppingList(tombId);
      }
    });

    // Web has no local rows, so an empty answer there means nothing.
    if (Platform.OS !== 'web') pruneItemPhotos(await getShoppingListItemPhotoKeys());

    // 5. Reload from SQLite after merge
    const merged = await loadLocalListsWithItems(accountId);
    if (useAccountStore.getState().currentAccountId !== accountId) return;

    // Web (no real SQLite): fall back to the freshly-pulled server rows, but
    // filter out archived ones — native's `merged` path already excludes them
    // (getAllShoppingLists filters is_archived=0), so the raw server fallback
    // must match that behavior or archived lists leak into the live web UI.
    set({
      lists: merged.length > 0 ? merged : serverLists.filter((l) => !l.isArchived),
      loadedAccountId: accountId,
    });
  } catch (e) {
    console.error('Failed to load shopping lists from SQLite:', e);
    set({ error: 'Failed to load shopping lists', isLoading: false });
  }
}
