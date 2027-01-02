import { View, FlatList, RefreshControl } from 'react-native';
import React, { useCallback } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Expense, Income } from '@budget/shared-types';
import { useStyles } from '@/theme';
import { TransactionActionSheet } from '@/components/TransactionActionSheet';
import { ExpenseListItem } from '@/components/expenses/ExpenseListItem';
import { IncomeListItem } from '@/components/expenses/IncomeListItem';
import { SavedViewsBar } from '@/components/expenses/SavedViewsBar';
import { clearedExpenseFilters, narrowsExpenses } from '@/features/expenses/clearFilters';
import { captureView } from '@/features/expenses/savedViews';
import { ExpenseFilterBar } from '@/components/expenses/ExpenseFilterBar';
import { UncategorizedBanner } from '@/components/categorize/UncategorizedBanner';
import { InboundReceiptsBanner } from '@/components/inboundMail/InboundReceiptsBanner';
import { PostSaveHintSlot } from '@/components/shared/PostSaveHintSlot';
import { useExpensesMobile } from './mobile/useExpensesMobile';
import { ExpensesMobileHeader } from './mobile/ExpensesMobileHeader';
import { ExpensesMobileEmpty } from './mobile/ExpensesMobileEmpty';
import { ExpensesMobileMap } from './mobile/ExpensesMobileMap';
import { useTransactionsStatus } from '@/features/loading/useTransactionsStatus';
import { ExpensesMobileFab } from './mobile/ExpensesMobileFab';
import { ExpensesMobileBulkBar } from './mobile/ExpensesMobileBulkBar';
import { ExpensesMobileBulkSheets } from './mobile/ExpensesMobileBulkSheets';
import { createStyles } from './mobile/screenStyles';
import { ResumeDraftRow } from './ResumeDraftRow';
import { WaitingReceiptsRow } from '@/components/receiptQueue/WaitingReceiptsRow';
import { useExpenseDraftStore } from '@/stores/expenseDraftStore';

const openWaitingReceipt = (queued: string) => router.push({ pathname: '/expense/receipt', params: { queued } });
const resumeExpenseDraft = () => router.push({ pathname: '/expense/new', params: { resumeDraft: '1' } });

const ItemSeparator = () => {
  const styles = useStyles(createStyles);
  return <View style={styles.separator} />;
};

/** Phone Transactions screen: composition of the pieces in `./mobile/`; state lives in `useExpensesMobile`. */
export function ExpensesMobile() {
  const styles = useStyles(createStyles);
  const s = useExpensesMobile();
  const transactions = useTransactionsStatus();
  const { multiSelect, activeTab, handleLongPress } = s;
  const hasDraft = useExpenseDraftStore((state) => !!state.draft);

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
    [multiSelect.isMultiSelect, multiSelect.selectedIds, multiSelect.toggleSelection],
  );

  const renderIncomeItem = useCallback(
    ({ item }: { item: Income }) => <IncomeListItem item={item} onLongPress={(i) => handleLongPress(i, 'income')} />,
    [],
  );

  const clearFilters = () => {
    if (activeTab === 'expenses') s.setExpenseFilters(clearedExpenseFilters(s.expenseFilters));
    else s.setIncomeFilters({ categoryId: null });
    if (s.searchVisible) s.toggleSearch(); // also empties the query on both tabs
  };

  const refreshControl = <RefreshControl refreshing={s.refreshing} onRefresh={s.onRefresh} />;

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ExpensesMobileHeader
        activeTab={activeTab}
        viewMode={s.viewMode}
        setViewMode={s.setViewMode}
        switchTab={s.switchTab}
        multiSelect={multiSelect}
        selectionTotal={s.selectionTotal}
        baseCurrency={s.baseCurrency}
        searchVisible={s.searchVisible}
        searchQuery={s.searchQuery}
        searchInputRef={s.searchInputRef}
        toggleSearch={s.toggleSearch}
        handleSearchChange={s.handleSearchChange}
        clearSearch={s.clearSearch}
      />

      {activeTab === 'expenses' && <ResumeDraftRow onResume={resumeExpenseDraft} />}
      {activeTab === 'expenses' && <WaitingReceiptsRow onOpen={openWaitingReceipt} />}
      {activeTab === 'expenses' && <InboundReceiptsBanner />}
      {activeTab === 'expenses' && <UncategorizedBanner onPress={() => router.push('/expense/categorize')} />}
      {activeTab === 'income' && (
        <UncategorizedBanner entityType="income" onPress={() => router.push('/income/categorize')} />
      )}

      <PostSaveHintSlot landing="transactions" onShown={s.onTopHintShown} containerStyle={styles.topHint} />

      <SavedViewsBar
        state={s.savedViewState}
        snapshot={captureView(s.savedViewState)}
        onApply={s.applySavedView}
        filterVisit={s.filterVisit}
        hintSuppressed={s.savedViewsHintSuppressed}
        onHintShown={s.onSavedViewsHintShown}
        onHintNode={s.onSavedViewsHintNode}
        saveOnlyWhenNarrowed
      />

      {/* Filters button + period chips, applied filters, checked counter + total, month navigator */}
      <ExpenseFilterBar
        activeTab={activeTab}
        expenseFilters={s.expenseFilters}
        setExpenseFilters={s.setExpenseFilters}
        incomeFilters={s.incomeFilters}
        setIncomeFilters={s.setIncomeFilters}
        categories={s.categories}
        merchantList={s.merchantList}
        filteredTotal={
          transactions.status === 'ready' || (activeTab === 'expenses' ? s.expenses : s.incomes).length > 0
            ? s.filteredTotal
            : null
        }
        baseCurrency={s.baseCurrency}
        merchantHintSuppressed={s.merchantHintSuppressed}
        sort={s.sort}
        onSort={s.setSort}
      />

      {s.savedViewsHintNode && <View style={styles.savedViewsHint}>{s.savedViewsHintNode}</View>}

      {/* Transaction list */}
      {activeTab === 'expenses' && s.viewMode === 'map' ? (
        <ExpensesMobileMap points={s.mapPoints} missingCount={s.missingCount} />
      ) : activeTab === 'expenses' ? (
        <FlatList
          // A new order starts at its top, not at the old scroll offset.
          key={`expenses:${s.sort}`}
          data={s.listedExpenses}
          renderItem={renderExpenseItem}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          refreshControl={refreshControl}
          ListEmptyComponent={
            <ExpensesMobileEmpty
              kind="expense"
              status={s.expenses.length > 0 ? 'ready' : transactions.status}
              onRetry={transactions.retry}
              onClearFilters={narrowsExpenses(s.expenseFilters) ? clearFilters : undefined}
            />
          }
          ItemSeparatorComponent={ItemSeparator}
        />
      ) : (
        <FlatList
          key={`income:${s.sort}`}
          data={s.listedIncomes}
          renderItem={renderIncomeItem}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          refreshControl={refreshControl}
          ListEmptyComponent={
            <ExpensesMobileEmpty
              kind="income"
              status={s.incomes.length > 0 ? 'ready' : transactions.status}
              onRetry={transactions.retry}
              onClearFilters={
                s.incomeFilters.categoryId !== null || s.incomeFilters.searchQuery.trim() !== '' ? clearFilters : undefined
              }
            />
          }
          ItemSeparatorComponent={ItemSeparator}
        />
      )}

      <ExpensesMobileFab
        activeTab={activeTab}
        canEdit={s.canEdit}
        isMultiSelect={multiSelect.isMultiSelect}
        fabOpen={s.fabOpen}
        fabAnimation={s.fabAnimation}
        toggleFab={s.toggleFab}
        handleScanReceipt={s.handleScanReceipt}
        handleVoiceInput={s.handleVoiceInput}
        handleAddExpense={s.handleAddExpense}
        onResumeDraft={hasDraft ? resumeExpenseDraft : undefined}
      />

      {multiSelect.isMultiSelect && (
        <ExpensesMobileBulkBar
          multiSelect={multiSelect}
          canEdit={s.canEdit}
          hasVehicles={s.vehicles.length > 0}
          hasPets={s.pets.length > 0}
          hasChildren={s.activeChildren.length > 0}
        />
      )}

      <ExpensesMobileBulkSheets
        multiSelect={multiSelect}
        categories={s.categories}
        allTags={s.allTags}
        activeChildren={s.activeChildren}
        vehicles={s.vehicles}
        pets={s.pets}
      />

      {/* Long-press action sheet */}
      <TransactionActionSheet
        visible={s.actionSheetVisible}
        onClose={() => s.setActionSheetVisible(false)}
        onEdit={s.handleEdit}
        onDuplicate={s.handleDuplicate}
        onDelete={s.handleDeleteFromList}
        canEdit={s.canEdit}
        onSelectMultiple={
          s.selectedTransaction?.type === 'expense'
            ? () => {
                multiSelect.enterMultiSelect(s.selectedTransaction!.id);
                s.setFabOpen(false);
                s.fabAnimation.setValue(0);
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
}
