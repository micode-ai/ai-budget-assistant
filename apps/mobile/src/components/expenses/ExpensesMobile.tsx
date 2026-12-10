import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Animated,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Expense, Income } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { TransactionActionSheet } from '@/components/TransactionActionSheet';
import { ExpenseListItem } from '@/components/expenses/ExpenseListItem';
import { IncomeListItem } from '@/components/expenses/IncomeListItem';
import { SavedViewsBar } from '@/components/expenses/SavedViewsBar';
import { captureView } from '@/features/expenses/savedViews';
import { ClearedBar } from '@/components/expenses/ClearedBar';
import { ExpenseFilterBar } from '@/components/expenses/ExpenseFilterBar';
import { BulkTagPickerSheet } from '@/components/BulkTagPickerSheet';
import { BulkChildPickerSheet } from '@/components/children/BulkChildPickerSheet';
import { BulkVehiclePickerSheet } from '@/components/vehicles/BulkVehiclePickerSheet';
import { useVehicles } from '@/features/vehicles/useVehicles';
import { BulkPetPickerSheet } from '@/components/pets/BulkPetPickerSheet';
import { usePets } from '@/features/pets/usePets';
import { ExpenseMapView } from '@/components/map/ExpenseMapView';
import { UncategorizedBanner } from '@/components/categorize/UncategorizedBanner';
import { InboundReceiptsBanner } from '@/components/inboundMail/InboundReceiptsBanner';
import { useExpensesScreenData } from '@/features/expenses/useExpensesScreenData';
import { categoryLabel } from '@/utils/entityLabel';
import { SelectionTotalChip } from '@/components/expenses/SelectionTotalChip';
import { summariseSelection } from '@/features/expenses/selectionTotal';
import { useExchangeRateStore } from '@/stores/exchangeRateStore';
import { fontFamilies } from '@/theme/typography';
import { useCommentCounts } from '@/features/transactionComments/useTransactionComments';
import { PostSaveHintSlot } from '@/components/shared/PostSaveHintSlot';
import { pickScreenSlot, TRANSACTIONS_SLOT_ORDER } from '@/features/contextHints/pickScreenSlot';
import { useSavedFilterHint } from '@/features/contextHints/useSavedFilterHint';

const NO_ROWS: { id: string }[] = [];

export function ExpensesMobile() {
  const { t } = useTranslation();
  // Car costs (ABA-805): the bulk action shows only on an account with a vehicle.
  const { vehicles } = useVehicles();
  // Pet costs (ABA-831): likewise only on an account with a pet.
  const { pets } = usePets();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  // The bulk sheets are bottom-anchored in an edge-to-edge app: their last row
  // must clear the system nav bar (ABA-483). One source for the base.
  const sheetPaddingBottom = theme.spacing[10] + insets.bottom;

  const {
    activeTab,
    viewMode,
    setViewMode,
    searchVisible,
    searchQuery,
    searchInputRef,
    refreshing,
    onRefresh,
    fabOpen,
    setFabOpen,
    fabAnimation,
    toggleFab,
    handleAddExpense,
    handleVoiceInput,
    handleScanReceipt,
    selectedTransaction,
    actionSheetVisible,
    setActionSheetVisible,
    handleLongPress,
    handleEdit,
    handleDuplicate,
    handleDeleteFromList,
    handleSearchChange,
    clearSearch,
    toggleSearch,
    switchTab,
    savedViewState,
    applySavedView,
    multiSelect,
    expenses,
    incomes,
    mapPoints,
    missingCount,
    baseCurrency,
    filteredTotal,
    categories,
    merchantList,
    allTags,
    canEdit,
    activeChildren,
    expenseFilters,
    setExpenseFilters,
    incomeFilters,
    setIncomeFilters,
    expensesLoading,
    incomesLoading,
  } = useExpensesScreenData();

  const rates = useExchangeRateStore((s) => s.rates);
  const selectionTotal = useMemo(
    () => summariseSelection(expenses, multiSelect.selectedIds, baseCurrency, rates),
    [expenses, multiSelect.selectedIds, baseCurrency, rates],
  );

  // Comment badges (ABA-917): one batched count call for the list on screen,
  // only on an account that has comments at all.
  useCommentCounts('expense', activeTab === 'expenses' ? expenses : NO_ROWS);
  useCommentCounts('income', activeTab === 'expenses' ? NO_ROWS : incomes);

  // One hint per screen: the post-save top slot ranks above H6 under the merchant filter.
  const [topHintShown, setTopHintShown] = useState(false);
  const onTopHintShown = useCallback((shown: boolean) => setTopHintShown(shown), []);
  // H14 under the saved-view chips ranks between them (TRANSACTIONS_SLOT_ORDER).
  const filterVisit = useSavedFilterHint(savedViewState);
  const [savedViewsHintShown, setSavedViewsHintShown] = useState(false);
  const onSavedViewsHintShown = useCallback((shown: boolean) => setSavedViewsHintShown(shown), []);
  const screenHintSlot = pickScreenSlot(TRANSACTIONS_SLOT_ORDER, {
    transactionsTop: topHintShown,
    savedViews: savedViewsHintShown,
    merchantFilter: true,
  });
  const merchantHintSuppressed = screenHintSlot !== 'merchantFilter';
  const [savedViewsHintNode, setSavedViewsHintNode] = useState<React.ReactNode | null>(null);
  const onSavedViewsHintNode = useCallback((n: React.ReactNode | null) => setSavedViewsHintNode(n), []);
  const savedViewsHintSuppressed = screenHintSlot !== 'savedViews';

  const renderExpenseItem = useCallback(
    ({ item }: { item: Expense }) => (
      <ExpenseListItem
        item={item}
        isMultiSelect={multiSelect.isMultiSelect}
        isSelected={multiSelect.selectedIds.has(item.id)}
        onToggleSelect={multiSelect.toggleSelection}
        onLongPress={(e) => handleLongPress(e, 'expense')}
      />
    ),
    [multiSelect.isMultiSelect, multiSelect.selectedIds, multiSelect.toggleSelection]
  );

  const renderIncomeItem = useCallback(
    ({ item }: { item: Income }) => (
      <IncomeListItem item={item} onLongPress={(i) => handleLongPress(i, 'income')} />
    ),
    []
  );

  const ExpenseEmptyComponent = () => {
    if (expensesLoading && expenses.length === 0) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <Ionicons name="receipt-outline" size={64} color={theme.colors.textDisabled} />
        <Text style={styles.emptyTitle}>{t('expenses.noExpenses')}</Text>
        <Text style={styles.emptySubtitle}>{t('expenses.addFirst')}</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => router.push('/expense/new')}>
          <Text style={styles.addButtonText}>{t('expenses.addExpense')}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const IncomeEmptyComponent = () => {
    if (incomesLoading && incomes.length === 0) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <Ionicons name="trending-up-outline" size={64} color={theme.colors.textDisabled} />
        <Text style={styles.emptyTitle}>{t('incomes.noIncomes')}</Text>
        <Text style={styles.emptySubtitle}>{t('incomes.addFirst')}</Text>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.colors.success }]}
          onPress={() => router.push('/income/new')}
        >
          <Text style={[styles.addButtonText, { color: theme.colors.onSemantic }]}>
            {t('incomes.addIncome')}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      {/* Header: multi-select bar OR segmented control */}
      {multiSelect.isMultiSelect ? (
        <View style={styles.multiSelectHeader}>
          <TouchableOpacity onPress={multiSelect.exitMultiSelect} style={styles.multiSelectCancel}>
            <Text style={styles.multiSelectCancelText}>{t('expenses.bulkCancel')}</Text>
          </TouchableOpacity>
          <View style={styles.multiSelectCountColumn}>
            <Text style={styles.multiSelectCount}>
              {t('expenses.bulkSelected', { count: multiSelect.selectedIds.size })}
            </Text>
            <SelectionTotalChip total={selectionTotal} baseCurrency={baseCurrency} />
          </View>
          <TouchableOpacity onPress={multiSelect.selectAll} style={styles.multiSelectSelectAll}>
            <Text style={styles.multiSelectSelectAllText}>{t('expenses.bulkSelectAll')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.segmentedControlRow}>
          <View style={styles.segmentedControl}>
            <TouchableOpacity
              style={[styles.segmentButton, activeTab === 'expenses' && styles.segmentButtonActive]}
              onPress={() => switchTab('expenses')}
            >
              <Text style={[styles.segmentText, activeTab === 'expenses' && styles.segmentTextActive]}>
                {t('expenses.tabExpenses')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segmentButton, activeTab === 'income' && styles.segmentButtonActive]}
              onPress={() => switchTab('income')}
            >
              <Text style={[styles.segmentText, activeTab === 'income' && styles.segmentTextActive]}>
                {t('expenses.tabIncome')}
              </Text>
            </TouchableOpacity>
          </View>
          {activeTab === 'expenses' && (
            <TouchableOpacity
              onPress={() => router.push('/receipts' as any)}
              style={styles.searchToggleButton}
              accessibilityRole="button"
              accessibilityLabel={t('receiptVault.title')}
            >
              <Ionicons name="receipt-outline" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
          {activeTab === 'expenses' && (
            <TouchableOpacity
              onPress={() => setViewMode(viewMode === 'map' ? 'list' : 'map')}
              style={styles.searchToggleButton}
              accessibilityLabel={viewMode === 'map' ? t('map.listView') : t('map.mapView')}
            >
              <Ionicons
                name={viewMode === 'map' ? 'list-outline' : 'map-outline'}
                size={20}
                color={viewMode === 'map' ? theme.colors.primary : theme.colors.textSecondary}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={toggleSearch} style={styles.searchToggleButton}>
            <Ionicons
              name={searchVisible ? 'close' : 'search'}
              size={20}
              color={searchVisible ? theme.colors.primary : theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Search bar */}
      {searchVisible && (
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color={theme.colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={handleSearchChange}
            placeholder={t('expenses.searchPlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="never"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={clearSearch} style={styles.searchClearButton}>
              <Ionicons name="close-circle" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {activeTab === 'expenses' && <InboundReceiptsBanner />}
      {activeTab === 'expenses' && (
        <UncategorizedBanner onPress={() => router.push('/expense/categorize')} />
      )}
      {activeTab === 'income' && (
        <UncategorizedBanner entityType="income" onPress={() => router.push('/income/categorize')} />
      )}

      <PostSaveHintSlot landing="transactions" onShown={onTopHintShown} containerStyle={styles.topHint} />

      <SavedViewsBar
        state={savedViewState}
        snapshot={captureView(savedViewState)}
        onApply={applySavedView}
        filterVisit={filterVisit}
        hintSuppressed={savedViewsHintSuppressed}
        onHintShown={onSavedViewsHintShown}
        onHintNode={onSavedViewsHintNode}
      />

      {/* Period chips + category/merchant filters + month navigator */}
      <ExpenseFilterBar
        activeTab={activeTab}
        expenseFilters={expenseFilters}
        setExpenseFilters={setExpenseFilters}
        incomeFilters={incomeFilters}
        setIncomeFilters={setIncomeFilters}
        categories={categories}
        merchantList={merchantList}
        filteredTotal={filteredTotal}
        baseCurrency={baseCurrency}
        merchantHintSuppressed={merchantHintSuppressed}
      />

      {activeTab === 'expenses' && <ClearedBar />}

      {savedViewsHintNode && <View style={styles.savedViewsHint}>{savedViewsHintNode}</View>}

      {/* Transaction list */}
      {activeTab === 'expenses' && viewMode === 'map' ? (
        <View style={styles.mapContainer}>
          {missingCount > 0 && (
            <View style={styles.mapBanner}>
              <Ionicons name="information-circle-outline" size={16} color={theme.colors.textSecondary} />
              <Text style={styles.mapBannerText}>{t('map.noLocationCount', { count: missingCount })}</Text>
            </View>
          )}
          <ExpenseMapView
            points={mapPoints}
            openLabel={t('map.open')}
            onPointPress={(pointId) => router.push(`/expense/${pointId}`)}
            style={styles.map}
          />
        </View>
      ) : activeTab === 'expenses' ? (
        <FlatList
          data={expenses}
          renderItem={renderExpenseItem}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={ExpenseEmptyComponent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      ) : (
        <FlatList
          data={incomes}
          renderItem={renderIncomeItem}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={IncomeEmptyComponent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      {/* Income FAB */}
      {activeTab === 'income' && canEdit && (
        <View style={styles.fabContainer}>
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: theme.colors.success }]}
            onPress={() => router.push('/income/new')}
            activeOpacity={0.9}
          >
            <Ionicons name="add" size={28} color={theme.colors.onSemantic} />
          </TouchableOpacity>
        </View>
      )}

      {/* Expense FAB overlay + options */}
      {fabOpen && canEdit && activeTab === 'expenses' && (
        <TouchableOpacity style={styles.fabOverlay} activeOpacity={1} onPress={toggleFab} />
      )}

      {canEdit && activeTab === 'expenses' && !multiSelect.isMultiSelect && (
        <View style={styles.fabContainer}>
          <Animated.View
            style={[
              styles.fabOption,
              {
                transform: [
                  { translateY: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, -180] }) },
                  { scale: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
                ],
                opacity: fabAnimation,
              },
            ]}
          >
            <TouchableOpacity style={styles.fabOptionButton} onPress={handleScanReceipt}>
              <Ionicons name="qr-code" size={22} color={theme.colors.textInverse} />
            </TouchableOpacity>
            <Animated.Text style={[styles.fabOptionLabel, { opacity: fabAnimation }]}>
              {t('expenses.scanReceipt')}
            </Animated.Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.fabOption,
              {
                transform: [
                  { translateY: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, -120] }) },
                  { scale: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
                ],
                opacity: fabAnimation,
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.fabOptionButton, { backgroundColor: theme.colors.accent }]}
              onPress={handleVoiceInput}
            >
              <Ionicons name="radio" size={22} color={theme.colors.textInverse} />
            </TouchableOpacity>
            <Animated.Text style={[styles.fabOptionLabel, { opacity: fabAnimation }]}>
              {t('expenses.voiceInput')}
            </Animated.Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.fabOption,
              {
                transform: [
                  { translateY: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }) },
                  { scale: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
                ],
                opacity: fabAnimation,
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.fabOptionButton, { backgroundColor: theme.colors.primary }]}
              onPress={handleAddExpense}
            >
              <Ionicons name="create" size={22} color={theme.colors.textInverse} />
            </TouchableOpacity>
            <Animated.Text style={[styles.fabOptionLabel, { opacity: fabAnimation }]}>
              {t('expenses.manualEntry')}
            </Animated.Text>
          </Animated.View>

          <TouchableOpacity style={styles.fab} onPress={toggleFab} activeOpacity={0.9}>
            <Animated.View
              style={{
                transform: [
                  {
                    rotate: fabAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '45deg'],
                    }),
                  },
                ],
              }}
            >
              <Ionicons name="add" size={28} color={theme.colors.textInverse} />
            </Animated.View>
          </TouchableOpacity>
        </View>
      )}

      {/* Bulk action bar */}
      {multiSelect.isMultiSelect && (
        <View style={styles.bulkActionBar}>
          {multiSelect.isBulkProcessing ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <>
              <TouchableOpacity
                style={styles.bulkActionButton}
                onPress={() => {
                  multiSelect.setShowBulkTagPicker(false);
                  multiSelect.setShowBulkCategoryPicker(true);
                }}
                disabled={multiSelect.selectedIds.size === 0}
              >
                <Ionicons
                  name="pricetag-outline"
                  size={20}
                  color={multiSelect.selectedIds.size > 0 ? theme.colors.primary : theme.colors.textDisabled}
                />
                <Text
                  style={[
                    styles.bulkActionText,
                    multiSelect.selectedIds.size === 0 && styles.bulkActionTextDisabled,
                  ]}
                >
                  {t('expenses.bulkSetCategory')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.bulkActionButton}
                onPress={() => {
                  multiSelect.setShowBulkCategoryPicker(false);
                  multiSelect.setShowBulkTagPicker(true);
                }}
                disabled={multiSelect.selectedIds.size === 0}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={20}
                  color={multiSelect.selectedIds.size > 0 ? theme.colors.accent : theme.colors.textDisabled}
                />
                <Text
                  style={[
                    styles.bulkActionText,
                    multiSelect.selectedIds.size === 0 && styles.bulkActionTextDisabled,
                  ]}
                >
                  {t('expenses.bulkAddTag')}
                </Text>
              </TouchableOpacity>

              {canEdit && vehicles.length > 0 && (
                <TouchableOpacity
                  style={styles.bulkActionButton}
                  onPress={() => {
                    multiSelect.setShowBulkCategoryPicker(false);
                    multiSelect.setShowBulkTagPicker(false);
                    multiSelect.setShowBulkChildPicker(false);
                    multiSelect.setShowBulkVehiclePicker(true);
                  }}
                  disabled={multiSelect.selectedIds.size === 0}
                >
                  <Ionicons
                    name="car-outline"
                    size={20}
                    color={multiSelect.selectedIds.size > 0 ? theme.colors.primary : theme.colors.textDisabled}
                  />
                  <Text
                    style={[
                      styles.bulkActionText,
                      multiSelect.selectedIds.size === 0 && styles.bulkActionTextDisabled,
                    ]}
                  >
                    {t('vehicles.bulkAssignShort')}
                  </Text>
                </TouchableOpacity>
              )}

              {canEdit && pets.length > 0 && (
                <TouchableOpacity
                  style={styles.bulkActionButton}
                  onPress={() => {
                    multiSelect.setShowBulkCategoryPicker(false);
                    multiSelect.setShowBulkTagPicker(false);
                    multiSelect.setShowBulkChildPicker(false);
                    multiSelect.setShowBulkVehiclePicker(false);
                    multiSelect.setShowBulkPetPicker(true);
                  }}
                  disabled={multiSelect.selectedIds.size === 0}
                >
                  <Ionicons
                    name="paw-outline"
                    size={20}
                    color={multiSelect.selectedIds.size > 0 ? theme.colors.primary : theme.colors.textDisabled}
                  />
                  <Text
                    style={[
                      styles.bulkActionText,
                      multiSelect.selectedIds.size === 0 && styles.bulkActionTextDisabled,
                    ]}
                  >
                    {t('pets.bulkAssignShort')}
                  </Text>
                </TouchableOpacity>
              )}

              {canEdit && activeChildren.length > 0 && (
                <TouchableOpacity
                  style={styles.bulkActionButton}
                  onPress={() => {
                    multiSelect.setShowBulkCategoryPicker(false);
                    multiSelect.setShowBulkTagPicker(false);
                    multiSelect.setShowBulkChildPicker(true);
                  }}
                  disabled={multiSelect.selectedIds.size === 0}
                >
                  <Ionicons
                    name="people-outline"
                    size={20}
                    color={multiSelect.selectedIds.size > 0 ? theme.colors.primary : theme.colors.textDisabled}
                  />
                  <Text
                    style={[
                      styles.bulkActionText,
                      multiSelect.selectedIds.size === 0 && styles.bulkActionTextDisabled,
                    ]}
                  >
                    {t('children.bulkAssignShort')}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.bulkActionButton}
                onPress={multiSelect.handleBulkDelete}
                disabled={multiSelect.selectedIds.size === 0}
              >
                <Ionicons
                  name="trash-outline"
                  size={20}
                  color={multiSelect.selectedIds.size > 0 ? theme.colors.danger : theme.colors.textDisabled}
                />
                <Text
                  style={[
                    styles.bulkActionText,
                    { color: multiSelect.selectedIds.size > 0 ? theme.colors.danger : theme.colors.textDisabled },
                  ]}
                >
                  {t('expenses.bulkDelete')}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      {/* Bulk category picker modal */}
      <Modal
        visible={multiSelect.showBulkCategoryPicker}
        transparent
        animationType="slide"
        onRequestClose={() => multiSelect.setShowBulkCategoryPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => multiSelect.setShowBulkCategoryPicker(false)}
        >
          <View
            style={[styles.modalSheet, { backgroundColor: theme.colors.surface, paddingBottom: sheetPaddingBottom }]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.textPrimary }]}>
                {t('expenses.bulkSetCategory')}
              </Text>
              <TouchableOpacity onPress={() => multiSelect.setShowBulkCategoryPicker(false)}>
                <Text style={[styles.modalAction, { color: theme.colors.primary }]}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              {categories.filter((c) => !c.isDeleted).map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.modalRow, { borderBottomColor: theme.colors.divider }]}
                  onPress={() => multiSelect.handleBulkSetCategory(cat.id)}
                >
                  <Ionicons
                    name={(cat.icon as any) || 'pricetag-outline'}
                    size={18}
                    color={theme.colors.primary}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={[styles.modalRowText, { color: theme.colors.textPrimary }]}>{categoryLabel(cat)}</Text>
                </TouchableOpacity>
              ))}
              {categories.filter((c) => !c.isDeleted).length === 0 && (
                <Text style={[styles.modalEmpty, { color: theme.colors.textTertiary }]}>
                  {t('expenses.categoryAll')}
                </Text>
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Bulk tag picker modal */}
      <Modal
        visible={multiSelect.showBulkTagPicker}
        transparent
        animationType="slide"
        onRequestClose={() => multiSelect.setShowBulkTagPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => multiSelect.setShowBulkTagPicker(false)}
        >
          <View
            style={[styles.modalSheet, { backgroundColor: theme.colors.surface, paddingBottom: sheetPaddingBottom }]}
          >
            <BulkTagPickerSheet
              tags={allTags}
              onConfirm={multiSelect.handleBulkAddTags}
              onClose={() => multiSelect.setShowBulkTagPicker(false)}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Bulk "Assign to child" modal (child costs). Bottom-anchored, so it clears the nav bar. */}
      <Modal
        visible={multiSelect.showBulkChildPicker}
        transparent
        animationType="slide"
        onRequestClose={() => multiSelect.setShowBulkChildPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => multiSelect.setShowBulkChildPicker(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.modalSheet,
              { backgroundColor: theme.colors.surface, paddingBottom: sheetPaddingBottom },
            ]}
          >
            <BulkChildPickerSheet
              children={activeChildren}
              onConfirm={(ids) => void multiSelect.handleBulkAssignChildren(ids)}
              onClose={() => multiSelect.setShowBulkChildPicker(false)}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Bulk "Assign to vehicle" modal (ABA-805). Bottom-anchored, so it clears the nav bar. */}
      <Modal
        visible={multiSelect.showBulkVehiclePicker}
        transparent
        animationType="slide"
        onRequestClose={() => multiSelect.setShowBulkVehiclePicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => multiSelect.setShowBulkVehiclePicker(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.modalSheet,
              { backgroundColor: theme.colors.surface, paddingBottom: sheetPaddingBottom },
            ]}
          >
            <BulkVehiclePickerSheet
              vehicles={vehicles}
              count={multiSelect.selectedIds.size}
              onConfirm={(vehicleId, kind) => void multiSelect.handleBulkAssignVehicle(vehicleId, kind)}
              onClose={() => multiSelect.setShowBulkVehiclePicker(false)}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Bulk "Assign to pet" modal (ABA-831). Bottom-anchored, so it clears the nav bar. */}
      <Modal
        visible={multiSelect.showBulkPetPicker}
        transparent
        animationType="slide"
        onRequestClose={() => multiSelect.setShowBulkPetPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => multiSelect.setShowBulkPetPicker(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.modalSheet,
              { backgroundColor: theme.colors.surface, paddingBottom: sheetPaddingBottom },
            ]}
          >
            <BulkPetPickerSheet
              pets={pets}
              count={multiSelect.selectedIds.size}
              onConfirm={(petId, kind) => void multiSelect.handleBulkAssignPet(petId, kind)}
              onClose={() => multiSelect.setShowBulkPetPicker(false)}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Long-press action sheet */}
      <TransactionActionSheet
        visible={actionSheetVisible}
        onClose={() => setActionSheetVisible(false)}
        onEdit={handleEdit}
        onDuplicate={handleDuplicate}
        onDelete={handleDeleteFromList}
        canEdit={canEdit}
        onSelectMultiple={
          selectedTransaction?.type === 'expense'
            ? () => {
                multiSelect.enterMultiSelect(selectedTransaction.id);
                setFabOpen(false);
                fabAnimation.setValue(0);
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  segmentedControlRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginHorizontal: theme.spacing[4],
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[1],
    gap: theme.spacing[2],
  },
  segmentedControl: {
    flex: 1,
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: 3,
  },
  searchToggleButton: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  savedViewsHint: {
    marginHorizontal: theme.spacing[4],
    marginVertical: theme.spacing[2],
  },
  topHint: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  searchBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  searchIcon: {
    marginRight: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  searchClearButton: {
    marginLeft: theme.spacing[1],
    padding: 2,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: theme.spacing[2],
    alignItems: 'center' as const,
    borderRadius: theme.borderRadius.md,
  },
  segmentButtonActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadows.sm,
  },
  segmentText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textTertiary,
  },
  segmentTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '600' as const,
  },
  listContent: {
    padding: theme.spacing[4],
    paddingBottom: 100,
    flexGrow: 1 as const,
  },
  separator: {
    height: theme.spacing[2],
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingHorizontal: theme.spacing[8],
  },
  emptyTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[4],
  },
  emptySubtitle: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    marginTop: theme.spacing[2],
    marginBottom: theme.spacing[6],
  },
  addButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius['3xl'],
  },
  addButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
  fabOverlay: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.scrim,
  },
  fabContainer: {
    position: 'absolute' as const,
    right: theme.spacing[5],
    bottom: theme.spacing[5],
    alignItems: 'flex-end' as const,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    ...theme.shadows.xl,
  },
  fabOption: {
    position: 'absolute' as const,
    right: 4,
    bottom: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  fabOptionButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.secondary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    ...theme.shadows.lg,
  },
  fabOptionLabel: {
    position: 'absolute' as const,
    right: 58,
    backgroundColor: theme.colors.surfaceElevated,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.sm,
    color: theme.colors.textPrimary,
    ...theme.textStyles.bodySmMedium,
    overflow: 'hidden' as const,
    ...theme.shadows.md,
  },
  multiSelectHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[1],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    marginHorizontal: theme.spacing[4],
    ...theme.shadows.sm,
  },
  multiSelectCancel: {
    minWidth: 60,
  },
  multiSelectCancelText: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.primary,
  },
  multiSelectCountColumn: {
    alignItems: 'center' as const,
  },
  multiSelectCount: {
    fontSize: 15,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  multiSelectSelectAll: {
    minWidth: 60,
    alignItems: 'flex-end' as const,
  },
  multiSelectSelectAllText: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.primary,
  },
  bulkActionBar: {
    flexDirection: 'row' as const,
    justifyContent: 'space-around' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  bulkActionButton: {
    flex: 1,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
  },
  bulkActionText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  bulkActionTextDisabled: {
    color: theme.colors.textDisabled,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end' as const,
  },
  modalSheet: {
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    padding: theme.spacing[5],
    // paddingBottom is inline (`sheetPaddingBottom`): base + insets.bottom (ABA-483).
  },
  modalHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[3],
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  modalAction: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.primary,
  },
  modalRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
  },
  modalRowText: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: theme.spacing[2],
  },
  modalEmpty: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    paddingVertical: theme.spacing[4],
  },
  mapContainer: { flex: 1 },
  map: { flex: 1 },
  mapBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
  },
  mapBannerText: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
});
