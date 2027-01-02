import { useState, useEffect, useCallback } from 'react';
import { View, TouchableOpacity, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useDebtStore } from '@/stores/debtStore';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { LoadGate } from '@/components/shared/LoadGate';
import { useTransactionsStatus } from '@/features/loading/useTransactionsStatus';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { DebtSummary } from '@budget/shared-types';
import { DebtSummaryCards } from '@/components/debts/DebtSummaryCards';
import { DebtSegmentedTabs, type DebtActiveTab } from '@/components/debts/DebtSegmentedTabs';
import { DebtFilterChips, type DebtFilterType } from '@/components/debts/DebtFilterChips';
import { DebtListItem } from '@/components/debts/DebtListItem';
import { AddDebtSheet } from '@/components/debts/AddDebtSheet';
import { DebtsEmptyState } from '@/components/debts/DebtsEmptyState';
import { DebtsBottomNav } from '@/components/debts/DebtsBottomNav';
import { InstallmentPlansSection } from '@/components/installments/InstallmentPlansSection';
import { LoansLink } from '@/components/loans/LoansLink';

export default function DebtsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<DebtActiveTab>('lent');
  const [activeFilter, setActiveFilter] = useState<DebtFilterType>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [showAddSheet, setShowAddSheet] = useState(false);

  const {
    lentDebts,
    borrowedDebts,
    loadDebts,
    loadFollowUps,
    getActiveDebts,
    getOverdueDebts,
    isLoading,
  } = useDebtStore();

  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  // On web debts are worked out from the transactions, so they are known only after those.
  const transactions = useTransactionsStatus();
  const transactionsReady = transactions.status === 'ready';
  const [knownFor, setKnownFor] = useState<string | null>(null);
  const status = !transactionsReady ? transactions.status : knownFor === currentAccountId ? 'ready' : 'loading';
  const userCurrency = useAuthStore((s) => s.user?.currencyCode || 'USD');
  const rates = useExchangeRateStore((s) => s.rates);

  useEffect(() => {
    void loadDebts().finally(() => {
      if (transactionsReady) setKnownFor(currentAccountId);
    });
  }, [currentAccountId, transactionsReady, loadDebts]);

  useEffect(() => {
    loadFollowUps();
  }, [currentAccountId, loadFollowUps]);

  useFocusEffect(
    useCallback(() => {
      loadDebts();
      loadFollowUps();
    }, [loadDebts, loadFollowUps]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadDebts(), loadFollowUps()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadDebts, loadFollowUps]);

  const getFilteredDebts = useCallback((): DebtSummary[] => {
    const type = activeTab;

    switch (activeFilter) {
      case 'active':
        return getActiveDebts(type);
      case 'overdue':
        return getOverdueDebts(type);
      case 'paid':
        return (type === 'lent' ? lentDebts : borrowedDebts).filter(
          (d) => d.status === 'paid',
        );
      case 'all':
      default:
        return type === 'lent' ? lentDebts : borrowedDebts;
    }
  }, [activeTab, activeFilter, lentDebts, borrowedDebts, getActiveDebts, getOverdueDebts]);

  const filteredDebts = getFilteredDebts();
  const totalLent = lentDebts.reduce(
    (sum, d) => sum + convertAmount(d.remainingAmount, d.currencyCode, userCurrency, rates), 0,
  );
  const totalBorrowed = borrowedDebts.reduce(
    (sum, d) => sum + convertAmount(d.remainingAmount, d.currencyCode, userCurrency, rates), 0,
  );

  const handleChangeTab = (tab: DebtActiveTab) => {
    setActiveTab(tab);
    setActiveFilter('all');
  };

  // An ELEMENT, not an inline component: a function defined here is a new component type on
  // every render, so FlatList remounted the whole header — and the instalment section's data
  // hook and open dialog with it — each time this screen re-rendered.
  const listHeader = (
    <View>
      <DebtSummaryCards
        totalLent={status === 'ready' ? totalLent : null}
        totalBorrowed={status === 'ready' ? totalBorrowed : null}
        currencyCode={userCurrency}
      />
      {/* Instalment / BNPL plans (ABA-914): money owed on a schedule, beside the debts. */}
      <InstallmentPlansSection />
      {/* Bank loans and mortgages have their own schedule. */}
      <LoansLink />
      <DebtSegmentedTabs activeTab={activeTab} onChange={handleChangeTab} />
      <DebtFilterChips activeFilter={activeFilter} onChange={setActiveFilter} />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <Stack.Screen
        options={{
          title: t('debt.debtsAndLoans'),
        }}
      />
      <FlatList
        data={filteredDebts}
        renderItem={({ item }) => <DebtListItem item={item} />}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing || isLoading} onRefresh={onRefresh} />
        }
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          status === 'ready' ? DebtsEmptyState : <LoadGate failed={status === 'failed'} onRetry={transactions.retry} rows={3} />
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
      <TouchableOpacity
        accessibilityRole="button" accessibilityLabel={t('a11y.add')}
        style={[styles.fab, { bottom: 90 + insets.bottom }]}
        activeOpacity={0.85}
        onPress={() => setShowAddSheet(true)}
      >
        <Ionicons name="add" size={28} color={theme.colors.textInverse} />
      </TouchableOpacity>

      <AddDebtSheet visible={showAddSheet} onClose={() => setShowAddSheet(false)} />

      <DebtsBottomNav bottomInset={insets.bottom} />
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[4],
    flexGrow: 1,
  },
  separator: {
    height: theme.spacing[3],
  },
  fab: {
    position: 'absolute' as const,
    right: theme.spacing[4],
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...theme.shadows.md,
    zIndex: 10,
  },
});
