import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { Platform } from 'react-native';
import { MMKV } from 'react-native-mmkv';
import type {
  ShoppingList,
  ShoppingListItem,
  BasketCompareItem,
  BasketCompareResponse,
  RestockSuggestion,
  DealSuggestion,
} from '@budget/shared-types';
import { generateUUID } from '@budget/shared-utils';
import i18n from '@/i18n';
import {
  upsertShoppingList,
  deleteShoppingList,
  updateShoppingList,
  markShoppingListSynced,
} from '@/db/shoppingListRepository';
import type { ShoppingListLocal } from '@/db/shoppingListRepository';
import {
  upsertShoppingListItem,
  updateShoppingListItem,
  softDeleteShoppingListItem,
  markShoppingListItemSynced,
  setShoppingListItemPhotoLocal,
} from '@/db/shoppingListItemRepository';
import type { ShoppingListItemLocal } from '@/db/shoppingListItemRepository';
import { api } from '@/services/api';
import { saveItemPhoto } from '@/features/shopping-list/itemPhotoFiles';
import { showAlert } from '@/utils/alert';
import { pullAndMergeShoppingLists, pushItemPhoto } from './shoppingListSync';
import { useAccountStore } from './accountStore';
import { useAuthStore } from './authStore';
import { useSubscriptionStore } from './subscriptionStore';
import { useUpgradeStore } from './upgradeStore';
import { useShoppingListAutoCheckStore } from './shoppingListAutoCheckStore';
import { usePriceHistoryStore } from './priceHistoryStore';
import {
  matchReceiptToShoppingList,
  buildProductAliasMap,
  type ReceiptReconciliationLine,
} from '@/features/shopping-list/receiptReconciliation';

const ACTIVE_LIST_KEY = 'shopping-active-list';
const mmkv = new MMKV({ id: 'shopping-list' });

interface ShoppingListState {
  lists: ShoppingList[];
  activeListId: string | null;
  items: ShoppingListItem[]; // derived: the active list's items, auto-recomputed below
  suggestions: RestockSuggestion[];
  deals: DealSuggestion[];
  basketResult: BasketCompareResponse | null;
  isComparing: boolean;
  isLoading: boolean;
  error: string | null;
  /**
   * The account whose lists `lists` holds: stamped by `pullAndMergeShoppingLists` once this
   * account's lists answered (native: the SQLite read; web: the server pull), cleared when the
   * lists are cleared (`hydrate` with no account, `reset()`). The Plan tab reads it to tell
   * "not loaded for this account" from "no items".
   */
  loadedAccountId: string | null;

  hydrate: () => Promise<void>;
  loadSuggestions: () => Promise<void>;
  dismissSuggestion: (canonicalName: string) => void;
  dismissDeal: (canonicalName: string, merchant: string) => void;
  loadDeals: () => Promise<void>;
  addItem: (
    rawLabel: string,
    canonicalName?: string | null,
    quantity?: number,
    extras?: { unitPrice?: number | null; note?: string | null; linkUrl?: string | null; photoBase64?: string | null },
  ) => Promise<void>;
  toggleChecked: (itemId: string) => void;
  /**
   * Auto-checks off every unchecked item, across all non-archived lists,
   * whose (canonicalName-or-rawLabel) matches a line on the just-scanned
   * receipt (ABA shopping-list-receipt-reconciliation). Reuses the same
   * local-SQLite + fire-and-forget-server write `toggleChecked` already
   * uses. Returns the matched items so the caller can show "N items checked
   * off" + an Undo affordance. No-ops when the auto-check preference is off.
   */
  reconcileWithReceipt: (
    receiptLines: ReceiptReconciliationLine[],
  ) => { checked: { id: string; rawLabel: string }[] };
  /** Reverts exactly the ids `reconcileWithReceipt` returned back to unchecked. */
  undoReceiptReconciliation: (itemIds: string[]) => void;
  updateQuantity: (itemId: string, qty: number) => void;
  /**
   * Edits an item's name, per-unit price (account currency), note and/or link.
   * Omitted fields are left alone; null clears price, note or link.
   */
  updateItemDetails: (
    itemId: string,
    patch: { rawLabel?: string; unitPrice?: number | null; note?: string | null; linkUrl?: string | null },
  ) => void;
  /** Sets the item's photo (JPEG base64), or removes it with null. */
  setItemPhoto: (itemId: string, imageBase64: string | null) => Promise<void>;
  removeItem: (itemId: string) => void;
  clearChecked: () => Promise<void>;
  createList: (name: string) => Promise<void>;
  deleteList: (id: string) => Promise<void>;
  renameList: (id: string, name: string) => Promise<void>;
  archiveList: (id: string) => Promise<void>;
  /** Sets (or clears with null) the list's trip budget cap, in the account currency. */
  setBudgetCap: (id: string, cap: number | null) => Promise<void>;
  /** Creates (or returns the already-active) guest share link, returning its
   * URL — shopping-list-guest-share-link. Throws on failure; caller alerts. */
  shareList: (id: string) => Promise<string>;
  /** Revokes the list's active guest link, if any. Safe to call blindly. */
  revokeShareLink: (id: string) => Promise<void>;
  setActiveList: (id: string) => void;
  compareBasket: (origin?: { lat: number; lng: number }) => Promise<void>;
  /** Clears the in-memory lists and the loaded stamp (sign-out). Keeps the device's active-list pointer. */
  reset: () => void;
}

export const useShoppingListStore = create<ShoppingListState>()(
  subscribeWithSelector((set, get) => ({
    lists: [],
    activeListId: mmkv.getString(ACTIVE_LIST_KEY) ?? null,
    items: [],
    suggestions: [],
    deals: [],
    basketResult: null,
    isComparing: false,
    isLoading: false,
    error: null,
    loadedAccountId: null,

    hydrate: async () => {
      set({ suggestions: [], deals: [] });

      const accountId = useAccountStore.getState().currentAccountId;
      if (!accountId) {
        set({ lists: [], isLoading: false, loadedAccountId: null });
        return;
      }

      await pullAndMergeShoppingLists(accountId, set as any);

      // Default the active list once we know what lists exist (first-ever
      // hydrate, or the previously-active list vanished — e.g. deleted on
      // another device).
      const { lists, activeListId } = get();
      if (lists.length > 0 && (!activeListId || !lists.some((l) => l.id === activeListId))) {
        const def = lists.find((l) => l.isDefault) ?? lists[0];
        get().setActiveList(def.id);
      }

      get().loadSuggestions();
      get().loadDeals();
    },

    loadSuggestions: async () => {
      try {
        const suggestions = await api.getRestockSuggestions();
        set({ suggestions });
      } catch (e) {
        console.warn('Failed to load restock suggestions:', e);
      }
    },

    dismissSuggestion: (canonicalName) => {
      set((s) => ({
        suggestions: s.suggestions.filter((x) => x.canonicalName !== canonicalName),
      }));
    },

    dismissDeal: (canonicalName, merchant) => {
      set((s) => ({
        deals: s.deals.filter((x) => !(x.canonicalName === canonicalName && x.merchant === merchant)),
      }));
    },

    loadDeals: async () => {
      try {
        const deals = await api.getDeals();
        set({ deals });
      } catch (e) {
        console.warn('Failed to load deal suggestions:', e);
      }
    },

    reset: () =>
      set({
        lists: [],
        suggestions: [],
        deals: [],
        basketResult: null,
        isComparing: false,
        isLoading: false,
        error: null,
        loadedAccountId: null,
      }),

    setActiveList: (id) => {
      set({ activeListId: id });
      mmkv.set(ACTIVE_LIST_KEY, id);
    },

    createList: async (name) => {
      const accountId = useAccountStore.getState().currentAccountId;
      if (!accountId) return;

      const id = generateUUID();
      const now = new Date();
      const userId = useAuthStore.getState().user?.id ?? '';

      const newList: ShoppingListLocal = {
        id,
        accountId,
        clientId: id,
        name,
        isDefault: false,
        isArchived: false,
        sortOrder: get().lists.length,
        createdByUserId: userId,
        budgetCap: null,
        items: [],
        isDeleted: false,
        syncStatus: 'pending',
        syncVersion: 0,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => ({ lists: [...state.lists, newList] }));

      try {
        await upsertShoppingList(newList);
      } catch (e) {
        console.error('Failed to insert shopping list in SQLite:', e);
      }

      // Row stays 'pending' (both in SQLite and in-memory) until the server
      // ack lands — marking it 'synced' before that would let a concurrent
      // hydrate()'s merge see a "synced" row absent from the server response
      // (the server hasn't processed the create yet) and tombstone it,
      // permanently deleting the list on the next pending-sweep push.
      api
        .createList({ clientId: id, name })
        .then(() => {
          markShoppingListSynced(id).catch(() => {});
        })
        .catch((e) => {
          // Offline (or server error) — row stays 'pending' and retries on
          // the next hydrate()'s pending-sweep. Do NOT revert/delete it.
          console.warn('Shopping list create sync deferred (offline?):', e);
        });
    },

    deleteList: async (id) => {
      const list = get().lists.find((l) => l.id === id);
      if (!list) return;

      set((state) => {
        const remaining = state.lists.filter((l) => l.id !== id);
        const activeListId =
          state.activeListId === id ? (remaining[0]?.id ?? null) : state.activeListId;
        return { lists: remaining, activeListId };
      });

      const nextActiveId = get().activeListId;
      if (nextActiveId) mmkv.set(ACTIVE_LIST_KEY, nextActiveId);
      else mmkv.delete(ACTIVE_LIST_KEY);

      try {
        // Cascade-soft-delete the list's local items (mirrors the server's
        // own deleteList transaction).
        for (const item of list.items) {
          await softDeleteShoppingListItem(item.id);
        }
        await deleteShoppingList(id);
      } catch (e) {
        console.error('Failed to delete shopping list in SQLite:', e);
      }

      api.deleteList(id).catch((e) =>
        console.warn('Shopping list delete sync deferred (offline?):', e),
      );
    },

    renameList: async (id, name) => {
      set((state) => ({
        lists: state.lists.map((l) => (l.id === id ? { ...l, name } : l)),
      }));

      try {
        await updateShoppingList(id, { name });
      } catch (e) {
        console.error('Failed to update shopping list in SQLite:', e);
      }

      // Row stays 'pending' until the server ack lands — see createList's
      // comment above for why marking it 'synced' early is unsafe.
      api
        .updateList(id, { name })
        .then(() => {
          markShoppingListSynced(id).catch(() => {});
        })
        .catch((e) => {
          console.warn('Shopping list rename sync deferred (offline?):', e);
        });
    },

    setBudgetCap: async (id, cap) => {
      set((state) => ({
        lists: state.lists.map((l) => (l.id === id ? { ...l, budgetCap: cap } : l)),
      }));

      try {
        await updateShoppingList(id, { budgetCap: cap });
      } catch (e) {
        console.error('Failed to update shopping list budget cap in SQLite:', e);
      }

      api
        .updateList(id, { budgetCap: cap })
        .then(() => {
          markShoppingListSynced(id).catch(() => {});
        })
        .catch((e) => {
          console.warn('Shopping list budget cap sync deferred (offline?):', e);
        });
    },

    archiveList: async (id) => {
      // Compute the remaining lists and the next active id UP FRONT and set
      // BOTH `lists` and `activeListId` in one `set(...)` call, BEFORE the
      // `await` below — mirrors deleteList's atomic pattern. Splitting these
      // across an `await` boundary leaves a window where `activeListId`
      // points to a list no longer in `lists`, flashing the active-list pill
      // to a generic/fallback title.
      const wasActive = get().activeListId === id;

      set((state) => {
        const remaining = state.lists.filter((l) => l.id !== id);
        const activeListId = wasActive
          ? (remaining[0]?.id ?? null)
          : state.activeListId;
        return { lists: remaining, activeListId };
      });

      const noListsRemain = wasActive && get().lists.length === 0;
      if (wasActive) {
        const nextActiveId = get().activeListId;
        if (nextActiveId) mmkv.set(ACTIVE_LIST_KEY, nextActiveId);
        else mmkv.delete(ACTIVE_LIST_KEY);
      }

      try {
        await updateShoppingList(id, { isArchived: true });
      } catch (e) {
        console.error('Failed to update shopping list in SQLite:', e);
      }

      // Row stays 'pending' until the server ack lands — see createList's
      // comment above for why marking it 'synced' early is unsafe.
      api
        .updateList(id, { isArchived: true })
        .then(() => {
          markShoppingListSynced(id).catch(() => {});
        })
        .catch((e) => {
          console.warn('Shopping list archive sync deferred (offline?):', e);
        });

      if (noListsRemain) {
        // No lists remain locally — re-hydrate to materialize a default list
        // from the server (activeListId/lists were already cleared above).
        await get().hydrate();
      }
    },

    // --- guest share link (shopping-list-guest-share-link) ---
    // Deliberately online-only, no SQLite mirror and no optimistic local
    // state (unlike every action above): the guest link is a server-side
    // bearer token this module has no offline notion of, same precedent as
    // account-transfers' moveExpense. Callers await and catch to alert.

    shareList: async (id) => {
      const res = await api.createShoppingListGuestLink(id);
      return res.url;
    },

    revokeShareLink: async (id) => {
      await api.revokeShoppingListGuestLink(id);
    },

    addItem: async (rawLabel, canonicalName = null, quantity = 1, extras = {}) => {
      const accountId = useAccountStore.getState().currentAccountId;
      const { lists, activeListId } = get();
      const listId = activeListId ?? lists.find((l) => l.isDefault)?.id ?? lists[0]?.id;
      if (!accountId || !listId) return;

      const list = lists.find((l) => l.id === listId);
      const id = generateUUID();
      const now = new Date();
      const userId = useAuthStore.getState().user?.id ?? '';

      const photoKey = extras.photoBase64 ? storePhoto(extras.photoBase64) : null;
      const newItem: ShoppingListItemLocal = {
        id,
        shoppingListId: listId,
        clientId: id,
        canonicalName: canonicalName ?? null,
        rawLabel,
        quantity,
        unitPrice: extras.unitPrice ?? null,
        note: extras.note ?? null,
        linkUrl: extras.linkUrl ?? null,
        photoKey,
        photoPending: photoKey !== null,
        linkPending: false,
        isChecked: false,
        addedByUserId: userId,
        sortOrder: list ? list.items.length : 0,
        accountId,
        isDeleted: false,
        syncStatus: 'pending',
        syncVersion: 0,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => ({
        lists: state.lists.map((l) =>
          l.id === listId ? { ...l, items: [...l.items, newItem] } : l,
        ),
      }));

      try {
        await upsertShoppingListItem(newItem);
      } catch (e) {
        console.error('Failed to insert shopping list item in SQLite:', e);
      }

      // Row stays 'pending' until the server ack lands — see createList's
      // comment above for why marking it 'synced' early is unsafe.
      api
        .addItem(listId, {
          clientId: id,
          canonicalName: canonicalName ?? undefined,
          rawLabel,
          quantity,
          unitPrice: extras.unitPrice ?? undefined,
          note: extras.note ?? undefined,
          linkUrl: extras.linkUrl ?? undefined,
        })
        .then(async () => {
          // The photo needs the item to exist on the server first.
          if (photoKey) await sendPhoto(id, photoKey, null, true);
          markShoppingListItemSynced(id).catch(() => {});
        })
        .catch((e) => {
          // Offline (or server error) — row stays 'pending' and retries on
          // the next hydrate()'s pending-sweep. Do NOT revert/delete it.
          console.warn('Shopping list item add sync deferred (offline?):', e);
        });
    },

    toggleChecked: (itemId) => {
      let nextChecked = false;
      set((state) => ({
        lists: state.lists.map((l) => ({
          ...l,
          items: l.items.map((it) => {
            if (it.id !== itemId) return it;
            nextChecked = !it.isChecked;
            return { ...it, isChecked: nextChecked };
          }),
        })),
      }));

      updateShoppingListItem(itemId, { isChecked: nextChecked }).catch((e) =>
        console.error('Failed to update shopping list item in SQLite:', e),
      );

      api.updateItem(itemId, { isChecked: nextChecked }).catch((e) =>
        console.warn('Shopping list item toggle sync deferred (offline?):', e),
      );
    },

    reconcileWithReceipt: (receiptLines) => {
      if (!useShoppingListAutoCheckStore.getState().enabled) {
        return { checked: [] };
      }

      // Same list scope as the AI chat's `removeItemsByName` — non-archived
      // lists only; an archived list is not something the user is actively
      // shopping from.
      const candidates = get()
        .lists.filter((l) => !l.isArchived)
        .flatMap((l) => l.items);

      // Best-effort, opportunistic alias resolution
      // (shopping-list-alias-aware-reconciliation): whatever product-alias
      // data the Products/Analytics screens already loaded THIS session is
      // reused here, read-only, in-memory — no network call is triggered by
      // this path. Empty when nothing has been loaded yet, which makes this
      // byte-identical to the pre-alias-aware behavior.
      const aliasMap = buildProductAliasMap(usePriceHistoryStore.getState().products);
      const matched = matchReceiptToShoppingList(candidates, receiptLines, aliasMap);
      if (matched.length === 0) return { checked: [] };

      const matchedIds = new Set(matched.map((m) => m.id));
      set((state) => ({
        lists: state.lists.map((l) => ({
          ...l,
          items: l.items.map((it) => (matchedIds.has(it.id) ? { ...it, isChecked: true } : it)),
        })),
      }));

      for (const it of matched) {
        updateShoppingListItem(it.id, { isChecked: true }).catch((e) =>
          console.error('Failed to auto-check shopping list item in SQLite:', e),
        );
        api.updateItem(it.id, { isChecked: true }).catch((e) =>
          console.warn('Shopping list item auto-check sync deferred (offline?):', e),
        );
      }

      return { checked: matched.map((it) => ({ id: it.id, rawLabel: it.rawLabel })) };
    },

    undoReceiptReconciliation: (itemIds) => {
      if (itemIds.length === 0) return;
      const idSet = new Set(itemIds);

      set((state) => ({
        lists: state.lists.map((l) => ({
          ...l,
          items: l.items.map((it) => (idSet.has(it.id) ? { ...it, isChecked: false } : it)),
        })),
      }));

      for (const id of itemIds) {
        updateShoppingListItem(id, { isChecked: false }).catch((e) =>
          console.error('Failed to undo shopping list auto-check in SQLite:', e),
        );
        api.updateItem(id, { isChecked: false }).catch((e) =>
          console.warn('Shopping list item undo sync deferred (offline?):', e),
        );
      }
    },

    updateQuantity: (itemId, qty) => {
      set((state) => ({
        lists: state.lists.map((l) => ({
          ...l,
          items: l.items.map((it) => (it.id === itemId ? { ...it, quantity: qty } : it)),
        })),
      }));

      updateShoppingListItem(itemId, { quantity: qty }).catch((e) =>
        console.error('Failed to update shopping list item in SQLite:', e),
      );

      api.updateItem(itemId, { quantity: qty }).catch((e) =>
        console.warn('Shopping list item quantity sync deferred (offline?):', e),
      );
    },

    updateItemDetails: (itemId, patch) => {
      set((state) => ({
        lists: state.lists.map((l) => ({
          ...l,
          items: l.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
        })),
      }));

      updateShoppingListItem(itemId, patch).catch((e) =>
        console.error('Failed to update shopping list item in SQLite:', e),
      );

      api.updateItem(itemId, patch).catch((e) =>
        console.warn('Shopping list item details sync deferred (offline?):', e),
      );
    },

    setItemPhoto: async (itemId, imageBase64) => {
      const previous = findItem(itemId)?.photoKey ?? null;
      const photoKey = imageBase64 ? storePhoto(imageBase64) : null;
      if (imageBase64 && !photoKey) return;
      applyPhotoKey(itemId, photoKey);

      try {
        await setShoppingListItemPhotoLocal(itemId, photoKey);
      } catch (e) {
        console.error('Failed to update shopping list item photo in SQLite:', e);
      }
      await sendPhoto(itemId, photoKey, previous);
    },

    removeItem: (itemId) => {
      set((state) => ({
        lists: state.lists.map((l) => ({
          ...l,
          items: l.items.filter((it) => it.id !== itemId),
        })),
      }));

      softDeleteShoppingListItem(itemId).catch((e) =>
        console.error('Failed to delete shopping list item in SQLite:', e),
      );

      api.deleteItem(itemId).catch((e) =>
        console.warn('Shopping list item delete sync deferred (offline?):', e),
      );
    },

    clearChecked: async () => {
      const { lists, activeListId } = get();
      const list = lists.find((l) => l.id === activeListId);
      if (!list) return;
      const checked = list.items.filter((it) => it.isChecked);
      if (checked.length === 0) return;

      set((state) => ({
        lists: state.lists.map((l) =>
          l.id === list.id ? { ...l, items: l.items.filter((it) => !it.isChecked) } : l,
        ),
      }));

      for (const it of checked) {
        try {
          await softDeleteShoppingListItem(it.id);
        } catch (e) {
          console.error('Failed to delete shopping list item in SQLite:', e);
        }
      }

      api.clearChecked(list.id).catch((e) =>
        console.warn('Shopping list clear-checked sync deferred (offline?):', e),
      );
    },

    compareBasket: async (origin?: { lat: number; lng: number }) => {
      const { lists, activeListId } = get();
      const list = lists.find((l) => l.id === activeListId);
      if (!list) return;

      const items: BasketCompareItem[] = list.items
        .filter((it) => !it.isChecked && it.canonicalName)
        .map((it) => ({ canonicalName: it.canonicalName as string, quantity: it.quantity }));

      if (items.length === 0) return;

      // Ensure the subscription tier is loaded before paywalling — the store defaults
      // to 'free', so a paid user who hasn't triggered a subscription load yet would
      // otherwise be wrongly blocked here (the server tier guard would allow them).
      if (!useSubscriptionStore.getState().isPro()) {
        await useSubscriptionStore.getState().loadSubscription();
        if (!useSubscriptionStore.getState().isPro()) {
          useUpgradeStore.getState().show(i18n.t('shoppingList.comparePaywall'), 'pro');
          return;
        }
      }

      set({ isComparing: true });
      try {
        const result = await api.compareBasket(items, origin);
        set({ basketResult: result, isComparing: false });
      } catch (e) {
        set({ isComparing: false });
        const status = (e as { status?: number }).status;
        if (status === 403) {
          useUpgradeStore.getState().show(i18n.t('shoppingList.comparePaywall'), 'pro');
        } else {
          console.warn('Basket compare failed:', e);
        }
      }
    },
  })),
);

function findItem(itemId: string): ShoppingListItem | undefined {
  return useShoppingListStore.getState().lists.flatMap((l) => l.items).find((it) => it.id === itemId);
}

function applyPhotoKey(itemId: string, photoKey: string | null): void {
  useShoppingListStore.setState((state) => ({
    lists: state.lists.map((l) => ({
      ...l,
      items: l.items.map((it) => (it.id === itemId ? { ...it, photoKey } : it)),
    })),
  }));
}

/** Keeps the photo locally under a new key; null (and a message) when it cannot be written. */
function storePhoto(imageBase64: string): string | null {
  const key = generateUUID();
  try {
    if (saveItemPhoto(key, imageBase64, 'image/jpeg')) return key;
  } catch (e) {
    console.error('Failed to store shopping list item photo:', e);
  }
  showAlert(i18n.t('common.error'), i18n.t('shoppingList.photoFailed'));
  return null;
}

/**
 * Pushes a photo change. The phone keeps an unsent one and retries with the next sync; web has
 * nowhere to keep it, so there a failure puts the previous photo back and says so.
 */
async function sendPhoto(itemId: string, photoKey: string | null, previous: string | null, itemOnServer = false): Promise<void> {
  let restore: string | null = null;
  try {
    if (await pushItemPhoto(itemId, photoKey, itemOnServer)) return;
  } catch (e) {
    console.warn('Shopping list item photo sync deferred (offline?):', e);
    if (Platform.OS !== 'web') return;
    restore = previous;
  }
  const item = findItem(itemId);
  // Changed again, or removed, meanwhile: that change speaks for itself.
  if (!item || item.photoKey !== photoKey) return;
  applyPhotoKey(itemId, restore);
  showAlert(i18n.t('common.error'), i18n.t('shoppingList.photoFailed'));
}

// Auto-recompute `items` (the active list's items) whenever `lists` or
// `activeListId` changes — mirrors expenseStore's totalThisMonth subscription.
function recomputeActiveItems(): void {
  const { lists, activeListId } = useShoppingListStore.getState();
  const items = lists.find((l) => l.id === activeListId)?.items ?? [];
  useShoppingListStore.setState({ items });
}

useShoppingListStore.subscribe((s) => s.lists, recomputeActiveItems);
useShoppingListStore.subscribe((s) => s.activeListId, recomputeActiveItems);
