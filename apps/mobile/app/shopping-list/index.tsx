import { useEffect, useMemo, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { useAccountStore } from '@/stores/accountStore';
import { useShoppingListItems } from '@/hooks/useShoppingListItems';
import { useShoppingListManagement } from '@/hooks/useShoppingListManagement';
import { AddItemModal } from '@/components/shopping-list/AddItemModal';
import { ListSwitcherModal } from '@/components/shopping-list/ListSwitcherModal';
import { TemplatesModal } from '@/components/shopping-list/TemplatesModal';
import { ListNameModal } from '@/components/shopping-list/ListNameModal';
import { ItemEditModal } from '@/components/shopping-list/ItemEditModal';
import { ShoppingListHeader } from '@/components/shopping-list/ShoppingListHeader';
import { ShoppingSuggestionStrips } from '@/components/shopping-list/ShoppingSuggestionStrips';
import { ShoppingTotalsCard } from '@/components/shopping-list/ShoppingTotalsCard';
import { ShoppingListRow } from '@/components/shopping-list/ShoppingListRow';
import { LoadGate } from '@/components/shared/LoadGate';
import { ShoppingBottomBar } from '@/components/shopping-list/ShoppingBottomBar';
import { useTheme, useStyles, type Theme } from '@/theme';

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
  // On web `isLoading` ends with the (always empty) local read, before the server has answered.
  const loaded = useShoppingListStore((s) => currentAccountId !== null && s.loadedAccountId === currentAccountId);
  const loadFailed = useShoppingListStore((s) => s.error !== null);
  const hydrate = useShoppingListStore((s) => s.hydrate);
  const toggleChecked = useShoppingListStore((s) => s.toggleChecked);
  const updateQuantity = useShoppingListStore((s) => s.updateQuantity);
  const removeItem = useShoppingListStore((s) => s.removeItem);
  const clearChecked = useShoppingListStore((s) => s.clearChecked);

  const itemActions = useShoppingListItems();
  const listActions = useShoppingListManagement();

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
      if (useShoppingListStore.getState().lists.length > 0) itemActions.openAddSheet();
      else listActions.openCreateList();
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
    [lists, activeListId, t]
  );

  const checkedCount = useMemo(() => items.filter((i) => i.isChecked).length, [items]);
  const comparableCount = useMemo(
    () => items.filter((i) => !i.isChecked && i.canonicalName).length,
    [items]
  );
  const budgetCap = lists.find((l) => l.id === activeListId)?.budgetCap ?? null;

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <Stack.Screen options={{ title: t('shoppingList.title') }} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ShoppingListHeader
          activeListName={activeListName}
          canShare={canEdit && lists.length > 0}
          checkedCount={checkedCount}
          onOpenSwitcher={listActions.openSwitcher}
          onOpenTemplates={listActions.openTemplates}
          onShare={listActions.handleShareList}
          onClearChecked={() => clearChecked()}
        />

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

        {lists.length > 0 && (
          <ShoppingSuggestionStrips
            suggestions={suggestions}
            deals={deals}
            onAddSuggestion={itemActions.handleAddSuggestion}
            onAddDeal={itemActions.handleAddDeal}
          />
        )}

        {!loaded && items.length === 0 ? (
          <LoadGate failed={loadFailed} onRetry={() => void hydrate()} />
        ) : lists.length === 0 ? (
          // All lists archived/deleted — the server no longer resurrects one,
          // so show a clean "create a list" state instead of silently
          // reviving the archived list (ABA archive-reappears fix).
          <View style={styles.emptyState}>
            <Ionicons name="cart-outline" size={40} color={theme.colors.textTertiary} />
            <Text style={styles.emptyText}>{t('shoppingList.noLists')}</Text>
            <TouchableOpacity style={styles.createListBtn} onPress={listActions.openCreateList}>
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
            <ShoppingTotalsCard
              items={items}
              budgetCap={budgetCap}
              currency={currency}
              onEditBudgetCap={
                canEdit && activeListId
                  ? () => listActions.openBudgetCap(activeListId, budgetCap)
                  : undefined
              }
            />
            <View style={styles.card}>
              {sortedItems.map((item, i) => (
                <ShoppingListRow
                  key={item.id}
                  item={item}
                  currency={currency}
                  isLast={i === sortedItems.length - 1}
                  onToggle={toggleChecked}
                  onEdit={itemActions.openItem}
                  onUpdateQuantity={updateQuantity}
                  onRemove={removeItem}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {lists.length > 0 && (
        <ShoppingBottomBar
          hasItems={items.length > 0}
          comparableCount={comparableCount}
          onAddItem={itemActions.openAddSheet}
          bottomInset={insets.bottom}
        />
      )}

      <AddItemModal
        visible={itemActions.addModalVisible}
        onClose={itemActions.closeAddSheet}
        onAddProduct={itemActions.handleAddProduct}
        onAddFreeText={itemActions.handleAddFreeText}
        onScanPriceTag={itemActions.scanNewPriceTag}
        bottomInset={insets.bottom}
      />

      <ItemEditModal
        state={itemActions.editState}
        photosAllowed={itemActions.photosAllowed}
        currency={currency}
        onCreate={itemActions.handleCreateFromSheet}
        onUpdate={itemActions.handleUpdateFromSheet}
        onClose={itemActions.closeItem}
        bottomInset={insets.bottom}
      />

      <ListSwitcherModal
        visible={listActions.switcherVisible}
        onClose={listActions.closeSwitcher}
        lists={lists}
        activeListId={activeListId}
        canEdit={canEdit}
        onSelectList={listActions.handleSelectList}
        onRenameList={listActions.openRenameList}
        onArchiveList={listActions.handleArchiveList}
        onDeleteList={listActions.handleDeleteListRow}
        onCreateList={listActions.openCreateList}
        bottomInset={insets.bottom}
      />

      <ListNameModal
        nameModal={listActions.nameModal}
        onChangeValue={listActions.changeNameValue}
        onSave={listActions.handleSaveNameModal}
        onClose={listActions.closeNameModal}
        bottomInset={insets.bottom}
      />

      <TemplatesModal
        visible={listActions.templatesVisible}
        onClose={listActions.closeTemplates}
        templates={listActions.templates}
        isLoading={listActions.templatesLoading}
        canEdit={canEdit}
        canSaveCurrent={listActions.canSaveCurrentAsTemplate}
        onApplyTemplate={listActions.handleApplyTemplate}
        onRenameTemplate={listActions.openRenameTemplate}
        onDeleteTemplate={listActions.handleDeleteTemplateRow}
        onSaveCurrentAsTemplate={listActions.openSaveCurrentAsTemplate}
        bottomInset={insets.bottom}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.background },
  scrollView: { flex: 1 },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[10] },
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
  emptyState: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[10],
    gap: theme.spacing[2],
  },
  emptyText: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
  },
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
});
