import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { showAlert } from '@/utils/alert';
import { shareLinkOrCopy } from '@/utils/shareLinkOrCopy';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { useShoppingListTemplateStore } from '@/stores/shoppingListTemplateStore';
import { useAccountStore } from '@/stores/accountStore';
import { AddItemModal } from '@/components/shopping-list/AddItemModal';
import { ListSwitcherModal } from '@/components/shopping-list/ListSwitcherModal';
import { TemplatesModal } from '@/components/shopping-list/TemplatesModal';
import { ListNameModal, type NameModalState } from '@/components/shopping-list/ListNameModal';
import { ItemEditModal, type ItemEditState, type ItemEditPatch } from '@/components/shopping-list/ItemEditModal';
import {
  computeBudgetCapStatus,
  computeShoppingListTotals,
  lineTotal,
  parsePriceInput,
} from '@/features/shopping-list/listTotals';
import { formatCurrency } from '@budget/shared-utils';
import type {
  ShoppingList,
  ShoppingListItem,
  ShoppingListTemplate,
  ProductListItem,
  RestockSuggestion,
  DealSuggestion,
} from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

export default function ShoppingListScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();

  const canEdit = useAccountStore((s) => s.canEdit());
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  // A list is priced in one currency: the account's.
  const currency = useAccountStore((s) => s.currentAccount()?.currencyCode ?? 'USD');

  const items = useShoppingListStore((s) => s.items);
  const lists = useShoppingListStore((s) => s.lists);
  const activeListId = useShoppingListStore((s) => s.activeListId);
  const suggestions = useShoppingListStore((s) => s.suggestions);
  const deals = useShoppingListStore((s) => s.deals);
  const isLoading = useShoppingListStore((s) => s.isLoading);
  const hydrate = useShoppingListStore((s) => s.hydrate);
  const addItem = useShoppingListStore((s) => s.addItem);
  const dismissSuggestion = useShoppingListStore((s) => s.dismissSuggestion);
  const dismissDeal = useShoppingListStore((s) => s.dismissDeal);
  const toggleChecked = useShoppingListStore((s) => s.toggleChecked);
  const updateQuantity = useShoppingListStore((s) => s.updateQuantity);
  const updateItemDetails = useShoppingListStore((s) => s.updateItemDetails);
  const removeItem = useShoppingListStore((s) => s.removeItem);
  const clearChecked = useShoppingListStore((s) => s.clearChecked);
  const setActiveList = useShoppingListStore((s) => s.setActiveList);
  const createList = useShoppingListStore((s) => s.createList);
  const renameList = useShoppingListStore((s) => s.renameList);
  const setBudgetCap = useShoppingListStore((s) => s.setBudgetCap);
  const archiveList = useShoppingListStore((s) => s.archiveList);
  const deleteList = useShoppingListStore((s) => s.deleteList);
  const shareList = useShoppingListStore((s) => s.shareList);
  const revokeShareLink = useShoppingListStore((s) => s.revokeShareLink);

  const templates = useShoppingListTemplateStore((s) => s.templates);
  const templatesLoading = useShoppingListTemplateStore((s) => s.isLoading);
  const loadTemplates = useShoppingListTemplateStore((s) => s.loadTemplates);
  const saveAsTemplate = useShoppingListTemplateStore((s) => s.saveAsTemplate);
  const renameTemplateAction = useShoppingListTemplateStore((s) => s.renameTemplate);
  const deleteTemplateAction = useShoppingListTemplateStore((s) => s.deleteTemplate);
  const applyTemplateAction = useShoppingListTemplateStore((s) => s.applyTemplate);

  // `?add=1` (the Plan tab's "+", `SHOPPING_ADD_ROUTE`): once this visit's lists have loaded, open
  // the add-item sheet, or the create-list sheet when there is no list — open to every member, like
  // the screen's own add button. Consumed once; without the
  // param nothing changes. Waiting for the hydrate keeps web (no local lists) from offering
  // "create a list" before the server answered.
  const { add } = useLocalSearchParams<{ add?: string }>();
  const addPending = useRef(add === '1');

  useEffect(() => {
    void hydrate().then(() => {
      if (!addPending.current) return;
      addPending.current = false;
      if (useShoppingListStore.getState().lists.length > 0) setAddModalVisible(true);
      else openCreateList();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAccountId]);

  // Unchecked items first, checked items sink to the bottom.
  const sortedItems = useMemo(() => {
    const unchecked = items.filter((i) => !i.isChecked);
    const checked = items.filter((i) => i.isChecked);
    return [...unchecked, ...checked];
  }, [items]);

  const activeListName = useMemo(
    () => lists.find((l) => l.id === activeListId)?.name ?? t('shoppingList.title'),
    [lists, activeListId, t],
  );

  // ─── Guest share link (shopping-list-guest-share-link) ────────────────────
  // No local "is a link active" state — Share always creates-or-returns the
  // active token, Revoke is a safe no-op when there is none. See
  // docs/contracts/shopping-list-guest-share-link.md.
  const handleShareList = () => {
    if (!activeListId) return;
    showAlert(t('shoppingList.shareList'), undefined, [
      {
        text: t('shoppingList.shareListAction'),
        onPress: async () => {
          let url: string;
          try {
            url = await shareList(activeListId);
          } catch (e) {
            console.warn('Failed to create shopping list share link:', e);
            showAlert(t('common.error'), t('shoppingList.shareLinkFailed'));
            return;
          }
          // Only a failed create is an error. A desktop browser has no share
          // sheet, so the link is copied (or shown) instead of being lost.
          const outcome = await shareLinkOrCopy(url, {
            share: (u) => Share.share({ message: u }),
            copy: (u) => Clipboard.setStringAsync(u),
          });
          if (outcome === 'copied') showAlert(t('shoppingList.linkCopied'), url);
          else if (outcome === 'manual') showAlert(t('shoppingList.shareList'), url);
        },
      },
      {
        text: t('shoppingList.revokeLinkAction'),
        style: 'destructive',
        onPress: async () => {
          try {
            await revokeShareLink(activeListId);
            showAlert(t('shoppingList.linkRevoked'));
          } catch (e) {
            console.warn('Failed to revoke shopping list share link:', e);
            showAlert(t('common.error'), t('shoppingList.shareLinkFailed'));
          }
        },
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const checkedCount = useMemo(() => items.filter((i) => i.isChecked).length, [items]);
  const totals = useMemo(() => computeShoppingListTotals(items), [items]);
  const budgetCap = lists.find((l) => l.id === activeListId)?.budgetCap ?? null;
  const capStatus = useMemo(() => computeBudgetCapStatus(items, budgetCap), [items, budgetCap]);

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

  const handleCreateFromSheet = (fields: { rawLabel: string; unitPrice: number | null; note: string | null }) => {
    addItem(fields.rawLabel, null, 1, { unitPrice: fields.unitPrice, note: fields.note });
  };
  const handleUpdateFromSheet = (itemId: string, patch: ItemEditPatch) => updateItemDetails(itemId, patch);
  const comparableCount = useMemo(
    () => items.filter((i) => !i.isChecked && i.canonicalName).length,
    [items],
  );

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

  // ─── List switcher bottom sheet ────────────────────────────────────────────
  // Create + Rename: all members. Archive + Delete: canEdit only.
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [nameModal, setNameModal] = useState<NameModalState | null>(null);

  const openSwitcher = () => setSwitcherVisible(true);
  const closeSwitcher = () => setSwitcherVisible(false);

  const handleSelectList = (id: string) => {
    setActiveList(id);
    closeSwitcher();
  };

  const openCreateList = () => setNameModal({ mode: 'create', value: '' });
  const openRenameList = (list: ShoppingList) =>
    setNameModal({ mode: 'rename', id: list.id, value: list.name });
  const closeNameModal = () => setNameModal(null);

  const handleSaveNameModal = () => {
    if (!nameModal) return;
    const trimmed = nameModal.value.trim();
    if (nameModal.mode === 'budgetCap') {
      const cap = parsePriceInput(trimmed);
      // undefined = not a valid amount: keep the sheet open instead of dropping the input.
      if (cap !== undefined && nameModal.id) {
        setBudgetCap(nameModal.id, cap);
        closeNameModal();
      }
      return;
    }
    if (!trimmed) {
      closeNameModal();
      return;
    }
    if (nameModal.mode === 'create') {
      createList(trimmed);
    } else if (nameModal.mode === 'rename' && nameModal.id) {
      renameList(nameModal.id, trimmed);
    } else if (nameModal.mode === 'saveTemplate') {
      const activeList = lists.find((l) => l.id === activeListId);
      if (activeList && activeList.items.length > 0) {
        saveAsTemplate(
          trimmed,
          activeList.items.map((it) => ({ rawLabel: it.rawLabel, canonicalName: it.canonicalName })),
        );
      }
    } else if (nameModal.mode === 'renameTemplate' && nameModal.id) {
      renameTemplateAction(nameModal.id, trimmed);
    }
    closeNameModal();
  };

  const handleArchiveList = (list: ShoppingList) => {
    showAlert(t('shoppingList.archiveList'), t('shoppingList.archiveListConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('shoppingList.archiveList'),
        style: 'destructive',
        onPress: () => archiveList(list.id),
      },
    ]);
  };

  const handleDeleteListRow = (list: ShoppingList) => {
    showAlert(t('shoppingList.deleteList'), t('shoppingList.deleteListConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteList(list.id) },
    ]);
  };

  // ─── "My weekly staples" templates bottom sheet ────────────────────────────
  // Save/rename/apply: all members. Delete: canEdit only — mirrors the list
  // switcher's own archive/delete split above.
  const [templatesVisible, setTemplatesVisible] = useState(false);
  const activeList = lists.find((l) => l.id === activeListId);
  const canSaveCurrentAsTemplate = (activeList?.items.length ?? 0) > 0;

  const openTemplates = () => {
    setTemplatesVisible(true);
    loadTemplates();
  };
  const closeTemplates = () => setTemplatesVisible(false);

  const openSaveCurrentAsTemplate = () => setNameModal({ mode: 'saveTemplate', value: '' });
  const openRenameTemplate = (template: ShoppingListTemplate) =>
    setNameModal({ mode: 'renameTemplate', id: template.id, value: template.name });

  const handleApplyTemplate = async (template: ShoppingListTemplate) => {
    if (!activeListId) return;
    closeTemplates();
    const result = await applyTemplateAction(template.id, activeListId);
    if (!result) return;
    // The apply happened server-side (not through the offline-first item
    // queue), so pull the active list's new state before showing it.
    await hydrate();
    if (result.addedCount === 0) {
      showAlert(t('shoppingList.templateApplied'), t('shoppingList.templateAllAlreadyOnList'));
    } else if (result.skippedCount > 0) {
      showAlert(
        t('shoppingList.templateApplied'),
        t('shoppingList.templateAppliedSomeSkipped', {
          added: result.addedCount,
          skipped: result.skippedCount,
        }),
      );
    }
  };

  const handleDeleteTemplateRow = (template: ShoppingListTemplate) => {
    showAlert(t('shoppingList.deleteTemplate'), t('shoppingList.deleteTemplateConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteTemplateAction(template.id) },
    ]);
  };

  const renderRow = (item: ShoppingListItem, isLast: boolean) => (
    <React.Fragment key={item.id}>
      <View style={styles.row}>
        <TouchableOpacity
          onPress={() => toggleChecked(item.id)}
          hitSlop={8}
          style={styles.checkboxTouch}
        >
          <View style={[styles.checkbox, item.isChecked && styles.checkboxChecked]}>
            {item.isChecked && (
              <Ionicons name="checkmark" size={14} color={theme.colors.textInverse} />
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.labelTouch}>
          <TouchableOpacity onPress={() => toggleChecked(item.id)} activeOpacity={0.7}>
            <Text
              style={[styles.label, item.isChecked && styles.labelChecked]}
              numberOfLines={2}
            >
              {item.rawLabel}
            </Text>
          </TouchableOpacity>
          {!!item.note && (
            <TouchableOpacity onPress={() => setEditTarget(item.id)} activeOpacity={0.7}>
              <Text style={styles.noteText} numberOfLines={2}>
                {item.note}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setEditTarget(item.id)}
            hitSlop={{ top: 4, bottom: 8, left: 0, right: 8 }}
            style={styles.priceTouch}
            accessibilityRole="button"
            accessibilityLabel={t('shoppingList.priceTitle')}
          >
            {item.unitPrice != null ? (
              <Text style={[styles.priceText, item.isChecked && styles.priceTextChecked]} numberOfLines={1}>
                {item.quantity !== 1
                  ? t('shoppingList.priceLine', {
                      price: formatCurrency(item.unitPrice, currency),
                      qty: item.quantity,
                      total: formatCurrency(lineTotal(item) ?? 0, currency),
                    })
                  : formatCurrency(item.unitPrice, currency)}
              </Text>
            ) : (
              <Text style={styles.addPriceText} numberOfLines={1}>
                {t('shoppingList.addPrice')}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View
          style={styles.stepper}
          accessibilityLabel={t('shoppingList.quantity')}
        >
          <TouchableOpacity
            onPress={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
            hitSlop={8}
            disabled={item.quantity <= 1}
          >
            <Ionicons
              name="remove-circle-outline"
              size={22}
              color={item.quantity <= 1 ? theme.colors.textDisabled : theme.colors.primary}
            />
          </TouchableOpacity>
          <Text style={styles.qtyText}>{item.quantity}</Text>
          <TouchableOpacity onPress={() => updateQuantity(item.id, item.quantity + 1)} hitSlop={8}>
            <Ionicons name="add-circle-outline" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => removeItem(item.id)} hitSlop={8} style={styles.trashTouch}>
          <Ionicons name="trash-outline" size={19} color={theme.colors.danger} />
        </TouchableOpacity>
      </View>
      {!isLast && <View style={styles.divider} />}
    </React.Fragment>
  );

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <Stack.Screen options={{ title: t('shoppingList.title') }} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.listHeaderRow}>
          <View style={styles.listHeaderLeft}>
            <TouchableOpacity
              style={styles.switcherPill}
              onPress={openSwitcher}
              hitSlop={8}
              accessibilityLabel={t('shoppingList.switchList')}
            >
              <Text style={styles.switcherPillText} numberOfLines={1}>
                {activeListName}
              </Text>
              <Ionicons name="chevron-down" size={16} color={theme.colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.templatesIconBtn}
              onPress={openTemplates}
              hitSlop={8}
              accessibilityLabel={t('shoppingList.templates')}
            >
              <Ionicons name="bookmark-outline" size={18} color={theme.colors.primary} />
            </TouchableOpacity>

            {canEdit && lists.length > 0 && (
              <TouchableOpacity
                style={styles.templatesIconBtn}
                onPress={handleShareList}
                hitSlop={8}
                accessibilityLabel={t('shoppingList.shareList')}
              >
                <Ionicons name="share-social-outline" size={18} color={theme.colors.primary} />
              </TouchableOpacity>
            )}
          </View>

          {checkedCount > 0 && (
            <TouchableOpacity style={styles.clearCheckedBtn} onPress={() => clearChecked()} hitSlop={8}>
              <Ionicons name="close-circle-outline" size={16} color={theme.colors.primary} />
              <Text style={styles.clearCheckedText} numberOfLines={1}>
                {t('shoppingList.clearChecked')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Gazetka match: not canEdit-gated — a viewer may read a leaflet too. */}
        <TouchableOpacity
          style={styles.leafletBtn}
          onPress={() => router.push({ pathname: '/leaflets', params: { from: 'pick' } })}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Ionicons name="newspaper-outline" size={18} color={theme.colors.primary} />
          <Text style={styles.leafletBtnText} numberOfLines={1}>
            {t('shoppingList.checkLeaflet')}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
        </TouchableOpacity>

        {lists.length > 0 && suggestions.length > 0 && (
          <View style={styles.restockSection}>
            <Text style={styles.restockTitle}>{t('shoppingList.restockTitle')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.restockRow}
            >
              {suggestions.map((s) => (
                <TouchableOpacity
                  key={s.canonicalName}
                  style={styles.restockChip}
                  onPress={() => handleAddSuggestion(s)}
                >
                  <Ionicons name="refresh-outline" size={14} color={theme.colors.primary} />
                  <Text style={styles.restockChipText} numberOfLines={1}>
                    {s.canonicalName}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {lists.length > 0 && deals.length > 0 && (
          <View style={styles.dealsSection}>
            <Text style={styles.dealsTitle}>{t('shoppingList.dealsTitle')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dealsRow}
            >
              {deals.map((d) => (
                <TouchableOpacity
                  key={`${d.canonicalName}-${d.merchant}`}
                  style={styles.dealChip}
                  onPress={() => handleAddDeal(d)}
                >
                  <View style={styles.dealChipTop}>
                    <Ionicons name="pricetag-outline" size={14} color={theme.colors.success} />
                    <Text style={styles.dealChipName} numberOfLines={1}>
                      {d.canonicalName}
                    </Text>
                  </View>
                  <View style={styles.dealChipBottom}>
                    <Text style={styles.dealChipPct}>
                      {t('shoppingList.dealDrop', { pct: d.dropPct })}
                    </Text>
                    <Text style={styles.dealChipMerchant} numberOfLines={1}>
                      {d.merchant}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {isLoading && items.length === 0 ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : lists.length === 0 ? (
          // All lists archived/deleted — the server no longer resurrects one,
          // so show a clean "create a list" state instead of silently
          // reviving the archived list (ABA archive-reappears fix).
          <View style={styles.emptyState}>
            <Ionicons name="cart-outline" size={40} color={theme.colors.textTertiary} />
            <Text style={styles.emptyText}>{t('shoppingList.noLists')}</Text>
            <TouchableOpacity style={styles.createListBtn} onPress={openCreateList}>
              <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
              <Text style={styles.createListBtnText}>{t('shoppingList.createFirstList')}</Text>
            </TouchableOpacity>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="cart-outline" size={40} color={theme.colors.textTertiary} />
            <Text style={styles.emptyText}>{t('shoppingList.emptyList')}</Text>
          </View>
        ) : (
          <>
            {(totals.hasAnyPrice || capStatus || canEdit) && (
              <View style={styles.totalsCard} accessibilityRole="summary">
                {capStatus && (
                  <View style={styles.totalsRow} accessibilityLiveRegion="polite">
                    <Text style={styles.totalsLabel}>
                      {t(capStatus.left < 0 ? 'shoppingList.budgetOver' : 'shoppingList.budgetLeft', {
                        cap: formatCurrency(budgetCap ?? 0, currency),
                      })}
                    </Text>
                    <Text
                      style={[
                        styles.totalsValue,
                        capStatus.level === 'warn' && { color: theme.colors.warning },
                        capStatus.level === 'over' && { color: theme.colors.danger },
                      ]}
                    >
                      {formatCurrency(Math.abs(capStatus.left), currency)}
                    </Text>
                  </View>
                )}
                {capStatus && capStatus.partial && (
                  <Text style={styles.totalsNote}>{t('shoppingList.budgetPartial')}</Text>
                )}
                {totals.hasAnyPrice && (
                <View style={styles.totalsRow}>
                  <Text style={styles.totalsLabel}>{t('shoppingList.totalRemaining')}</Text>
                  <Text style={styles.totalsValue}>{formatCurrency(totals.remaining, currency)}</Text>
                </View>
                )}
                {totals.hasAnyPrice && totals.remaining !== totals.total && (
                  <View style={styles.totalsRow}>
                    <Text style={styles.totalsSubLabel}>{t('shoppingList.totalAll')}</Text>
                    <Text style={styles.totalsSubValue}>{formatCurrency(totals.total, currency)}</Text>
                  </View>
                )}
                {canEdit && activeListId && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() =>
                      setNameModal({
                        mode: 'budgetCap',
                        id: activeListId,
                        value: budgetCap != null ? String(budgetCap) : '',
                      })
                    }
                  >
                    <Text style={[styles.totalsNote, { color: theme.colors.primary }]}>
                      {t(budgetCap == null ? 'shoppingList.budgetSet' : 'shoppingList.budgetEdit')}
                    </Text>
                  </TouchableOpacity>
                )}
                {totals.unpricedCount > 0 && (
                  <Text style={styles.totalsNote}>
                    {t('shoppingList.unpricedCount', { count: totals.unpricedCount })}
                  </Text>
                )}
              </View>
            )}
            <View style={styles.card}>
              {sortedItems.map((item, i) => renderRow(item, i === sortedItems.length - 1))}
            </View>
          </>
        )}
      </ScrollView>

      {lists.length > 0 && (
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.bottomBarRow}>
          <TouchableOpacity style={styles.addBtn} onPress={() => setAddModalVisible(true)}>
            <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
            <Text style={styles.addBtnText} numberOfLines={1}>
              {t('shoppingList.addItem')}
            </Text>
          </TouchableOpacity>
          {items.length > 0 && (
            <View style={styles.compareGroup}>
              <TouchableOpacity
                style={[styles.compareBtn, comparableCount === 0 && styles.compareBtnDisabled]}
                onPress={() => router.push('/shopping-list/compare')}
                disabled={comparableCount === 0}
              >
                <Ionicons name="storefront-outline" size={18} color={theme.colors.textInverse} />
                <Text style={styles.compareBtnText} numberOfLines={1}>
                  {t('shoppingList.compareCta')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.mapIconBtn}
                onPress={() => router.push('/shopping-list/map')}
                accessibilityLabel={t('shoppingList.mapTitle')}
              >
                <Ionicons name="map-outline" size={22} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
      )}

      <AddItemModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onAddProduct={handleAddProduct}
        onAddFreeText={handleAddFreeText}
        onScanPriceTag={() => {
          setAddModalVisible(false);
          setEditTarget('create-scan');
        }}
        bottomInset={insets.bottom}
      />

      <ItemEditModal
        state={editState}
        currency={currency}
        onCreate={handleCreateFromSheet}
        onUpdate={handleUpdateFromSheet}
        onClose={() => setEditTarget(null)}
        bottomInset={insets.bottom}
      />

      <ListSwitcherModal
        visible={switcherVisible}
        onClose={closeSwitcher}
        lists={lists}
        activeListId={activeListId}
        canEdit={canEdit}
        onSelectList={handleSelectList}
        onRenameList={openRenameList}
        onArchiveList={handleArchiveList}
        onDeleteList={handleDeleteListRow}
        onCreateList={openCreateList}
        bottomInset={insets.bottom}
      />

      <ListNameModal
        nameModal={nameModal}
        onChangeValue={(value) => setNameModal((m) => (m ? { ...m, value } : m))}
        onSave={handleSaveNameModal}
        onClose={closeNameModal}
        bottomInset={insets.bottom}
      />

      <TemplatesModal
        visible={templatesVisible}
        onClose={closeTemplates}
        templates={templates}
        isLoading={templatesLoading}
        canEdit={canEdit}
        canSaveCurrent={canSaveCurrentAsTemplate}
        onApplyTemplate={handleApplyTemplate}
        onRenameTemplate={openRenameTemplate}
        onDeleteTemplate={handleDeleteTemplateRow}
        onSaveCurrentAsTemplate={openSaveCurrentAsTemplate}
        bottomInset={insets.bottom}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.background },
  scrollView: { flex: 1 },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[10] },

  // The clear-checked action lives beside the list switcher, NOT in the header.
  // In the header it was `theme.colors.primary` text on a `theme.colors.primary`
  // header (see `headerStyle` in app/_layout.tsx) — orange on orange, invisible —
  // and, being a long label in most of the 9 locales, it squeezed the centred
  // title down to "Lista zaku...". Down here it sits on `surface` and reads.
  listHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[3],
  },
  // Groups the switcher + templates buttons so `justifyContent: space-between`
  // above only ever splits the row into two slots (this group vs. the
  // conditional clear-checked button) — a bare third sibling would let
  // space-between spread it into the middle of the row instead of hugging
  // the switcher pill.
  listHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    flex: 1,
    flexShrink: 1,
  },
  templatesIconBtn: {
    width: 36,
    height: 36,
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  clearCheckedBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexShrink: 1,
    gap: theme.spacing[1],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[1],
  },
  clearCheckedText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, flexShrink: 1 },

  switcherPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[2],
    flexShrink: 1,
    maxWidth: '100%' as const,
  },
  switcherPillText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.semiBold,
    flexShrink: 1,
  },

  restockSection: { marginBottom: theme.spacing[3] },
  restockTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  restockRow: { gap: theme.spacing[2], paddingBottom: theme.spacing[0.5] },
  restockChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    maxWidth: 180,
  },
  restockChipText: { ...theme.textStyles.bodySm, color: theme.colors.primary, fontFamily: fontFamilies.medium },

  dealsSection: { marginBottom: theme.spacing[3] },
  dealsTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  dealsRow: { gap: theme.spacing[2], paddingBottom: theme.spacing[0.5] },
  dealChip: {
    backgroundColor: theme.colors.successLight,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    maxWidth: 200,
    gap: theme.spacing[1],
  },
  dealChipTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
  },
  dealChipName: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
    flexShrink: 1,
  },
  dealChipBottom: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
  },
  dealChipPct: { ...theme.textStyles.bodySm, color: theme.colors.success, fontFamily: fontFamilies.bold },
  dealChipMerchant: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    flexShrink: 1,
  },

  leafletBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    marginBottom: theme.spacing[3],
  },
  leafletBtnText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, flex: 1 },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[4],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    gap: theme.spacing[3],
  },
  checkboxTouch: { flexShrink: 0 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  checkboxChecked: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  labelTouch: { flex: 1 },
  label: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  labelChecked: { color: theme.colors.textTertiary, textDecorationLine: 'line-through' as const },
  priceTouch: { alignSelf: 'flex-start' as const, marginTop: theme.spacing[0.5] },
  noteText: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary, marginTop: theme.spacing[0.5] },
  priceText: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  priceTextChecked: { color: theme.colors.textTertiary },
  addPriceText: { ...theme.textStyles.bodySm, color: theme.colors.primary },

  totalsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    marginBottom: theme.spacing[3],
    gap: theme.spacing[1],
  },
  totalsRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  totalsLabel: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flexShrink: 1 },
  totalsValue: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  totalsSubLabel: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flexShrink: 1 },
  totalsSubValue: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  totalsNote: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary },
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    flexShrink: 0,
  },
  qtyText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    minWidth: 18,
    textAlign: 'center' as const,
  },
  trashTouch: { flexShrink: 0 },
  divider: { height: 1, backgroundColor: theme.colors.divider },

  emptyState: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[10],
    gap: theme.spacing[2],
  },
  emptyText: { ...theme.textStyles.body, color: theme.colors.textTertiary, textAlign: 'center' as const },
  createListBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    marginTop: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  createListBtnText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },

  bottomBar: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  // Three controls, two of them with labels that are long in most of the nine
  // locales, do not fit one 360dp row. They used to be forced into one anyway:
  // `addBtn` had no flex at all, and React Native (unlike the web) defaults
  // `flexShrink` to 0, so it never gave ground; `compareBtn` had `flex: 1`
  // (basis 0) and absorbed the entire shortfall. Its content then overflowed
  // its own box — RN does not clip by default — so in Polish the storefront
  // icon spilled left across the neighbouring button's border and the label
  // wrapped onto a second line.
  //
  // So the row is allowed to WRAP instead. Both sides size from their content
  // (`flexBasis: 'auto'`) and carry a `minWidth`, so on a narrow screen or in a
  // long language the compare group drops to its own line and each control gets
  // full width; on a wide screen it stays a single row. `compareGroup` keeps the
  // map button welded to the compare button so wrapping can never strand it
  // alone on a line of its own.
  bottomBarRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    rowGap: theme.spacing[2],
    columnGap: theme.spacing[2],
  },
  addBtn: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto' as const,
    minWidth: 150,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[1.5],
    paddingVertical: theme.spacing[3.5],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  addBtnText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, flexShrink: 1 },
  compareGroup: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto' as const,
    minWidth: 200,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  compareBtn: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
  },
  compareBtnDisabled: { opacity: 0.45 },
  compareBtnText: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textInverse,
    flexShrink: 1,
  },
  mapIconBtn: {
    width: 48,
    height: 48,
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
