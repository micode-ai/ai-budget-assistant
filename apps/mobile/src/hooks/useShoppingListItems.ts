import { useMemo, useState } from 'react';
import type { ProductListItem, RestockSuggestion, DealSuggestion } from '@budget/shared-types';
import type { ItemEditState, ItemEditPatch } from '@/components/shopping-list/ItemEditModal';
import { useShoppingListStore } from '@/stores/shoppingListStore';

/**
 * Adding and editing items of the active list: the add-item sheet, the item
 * edit sheet (with its price-tag scan entry) and the suggestion chips.
 */
export function useShoppingListItems() {
  const items = useShoppingListStore((s) => s.items);
  const addItem = useShoppingListStore((s) => s.addItem);
  const dismissSuggestion = useShoppingListStore((s) => s.dismissSuggestion);
  const dismissDeal = useShoppingListStore((s) => s.dismissDeal);
  const updateItemDetails = useShoppingListStore((s) => s.updateItemDetails);

  // ─── Item edit sheet (name / price / note, scan a price tag) ──────────────
  // Editable by any member, like quantity — a price is a note about the list,
  // not a write to the account's money. The open item is held by id and read
  // live from the store, so a background pull cannot strand a stale copy.
  const [editTarget, setEditTarget] = useState<'create-scan' | string | null>(null);
  const editState = useMemo<ItemEditState>(() => {
    if (editTarget === null) return null;
    if (editTarget === 'create-scan') return { mode: 'create', autoScan: 'camera' };
    const found = items.find((i) => i.id === editTarget);
    return found ? { mode: 'edit', item: found } : null;
  }, [items, editTarget]);

  const handleCreateFromSheet = (fields: {
    rawLabel: string;
    unitPrice: number | null;
    note: string | null;
  }) => {
    addItem(fields.rawLabel, null, 1, { unitPrice: fields.unitPrice, note: fields.note });
  };
  const handleUpdateFromSheet = (itemId: string, patch: ItemEditPatch) =>
    updateItemDetails(itemId, patch);

  // ─── Add-item bottom sheet ────────────────────────────────────────────────
  const [addModalVisible, setAddModalVisible] = useState(false);

  const handleAddProduct = (product: ProductListItem) => {
    addItem(product.canonicalName, product.canonicalName, 1);
  };

  const handleAddFreeText = (text: string) => {
    addItem(text, null, 1);
  };

  // ─── Restock suggestions strip (all members, not canEdit-gated) ───────────
  const handleAddSuggestion = (suggestion: RestockSuggestion) => {
    addItem(suggestion.canonicalName, suggestion.canonicalName, 1);
    dismissSuggestion(suggestion.canonicalName);
  };

  // ─── Deal suggestions strip (all members, not canEdit-gated) ──────────────
  const handleAddDeal = (deal: DealSuggestion) => {
    addItem(deal.canonicalName, deal.canonicalName, 1);
    dismissDeal(deal.canonicalName, deal.merchant);
  };

  const openAddSheet = () => setAddModalVisible(true);
  const closeAddSheet = () => setAddModalVisible(false);
  const scanNewPriceTag = () => {
    setAddModalVisible(false);
    setEditTarget('create-scan');
  };
  const openItem = (itemId: string) => setEditTarget(itemId);
  const closeItem = () => setEditTarget(null);

  return {
    addModalVisible,
    openAddSheet,
    closeAddSheet,
    scanNewPriceTag,
    editState,
    openItem,
    closeItem,
    handleCreateFromSheet,
    handleUpdateFromSheet,
    handleAddProduct,
    handleAddFreeText,
    handleAddSuggestion,
    handleAddDeal,
  };
}
