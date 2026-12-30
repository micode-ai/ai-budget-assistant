import { useState, useCallback, useEffect, useMemo } from 'react';
import { useFocusEffect } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { useBudgetStore } from '@/stores/budgetStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useBudgetProgressInputs } from '@/features/budgets/useBudgetProgress';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useWalletStore, walletLoadedFor } from '@/stores/walletStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useInvestmentStore } from '@/stores/investmentStore';
import { useDebtStore } from '@/stores/debtStore';
import { useWidgetVisibilityStore } from '@/stores/widgetVisibilityStore';
import { useQuickActionStore } from '@/stores/quickActionStore';
import { alertsBadgeCount } from '@/features/alerts/alertsPanelItems';
import { useNotificationHistoryStore } from '@/stores/notificationHistoryStore';
import { useAlertStore } from '@/stores/alertStore';
import { useInvitationStore } from '@/stores/invitationStore';
import { useSafeToSpend } from '@/features/insights/useSafeToSpend';
import { useFinancialMonth } from '@/hooks/useFinancialMonth';
import { recomputeExpenseTotals } from '@/stores/expenseStore';
import { recomputeIncomeTotals } from '@/stores/incomeStore';
import { pullStampForAccount } from '@/features/dashboard/dataReadiness';

/**
 * Owns all Zustand store subscriptions + derived data + effects for the home
 * dashboard screen. Pure data layer — no theme/i18n/UI-local state (those stay
 * in `DashboardMobile`/`DashboardDesktop` or the components that render them).
 */
export function useHomeScreenData() {
  const [refreshing, setRefreshing] = useState(false);
  const [widgetRefreshKey, setWidgetRefreshKey] = useState(0);

  // Selectors, not whole stores: every isLoading flip in any of these re-rendered the
  // dashboard and all its widgets. The budget store stays whole on purpose —
  // getMonthlyBudgetSummary() is called in render and reads its state.
  const user = useAuthStore((s) => s.user);
  const { getMonthlyBudgetSummary } = useBudgetStore();
  useBudgetProgressInputs();
  const canEdit = useAccountStore((s) => s.canEdit());
  const { walletSummary, loadWallet } = useWalletStore(
    useShallow((s) => ({ walletSummary: s.walletSummary, loadWallet: s.loadWallet })),
  );
  const { convertedIncomeTotal, convertedExpenseTotal, loadRates, rates } = useExchangeRateStore(
    useShallow((s) => ({
      convertedIncomeTotal: s.convertedIncomeTotal,
      convertedExpenseTotal: s.convertedExpenseTotal,
      loadRates: s.loadRates,
      rates: s.rates,
    })),
  );
  const { level, levelProgress, currentStreak, loadProfile } = useGamificationStore(
    useShallow((s) => ({ level: s.level, levelProgress: s.levelProgress, currentStreak: s.currentStreak, loadProfile: s.loadProfile })),
  );
  const investmentSummary = useInvestmentStore((s) => s.summary);
  const loadInvestmentSummary = useInvestmentStore((s) => s.loadSummary);
  const { lentDebts, borrowedDebts, loadDebts } = useDebtStore(
    useShallow((s) => ({ lentDebts: s.lentDebts, borrowedDebts: s.borrowedDebts, loadDebts: s.loadDebts })),
  );
  const currentAccountType = useAccountStore((s) => s.accounts.find((a) => a.id === s.currentAccountId)?.type);
  const widgetVisibility = useWidgetVisibilityStore((s) => s.visibility);
  const widgetOrder = useWidgetVisibilityStore((s) => s.order);
  const quickActionVisibility = useQuickActionStore((s) => s.visibility);
  const quickActionOrder = useQuickActionStore((s) => s.order);
  const unreadAlertCount = alertsBadgeCount({
    unreadCount: useAlertStore((s) => s.unreadCount),
    invitationCount: useInvitationStore((s) => s.invitations.length),
    notificationCount: useNotificationHistoryStore((s) => s.unreadCount),
  });
  const loadAlerts = useAlertStore((s) => s.loadAlerts);
  const { data: safeToSpendData, hasEnoughData: hasSafeToSpend } = useSafeToSpend();

  const currentAccountId = useAccountStore((s) => s.currentAccountId);

  const currency = user?.currencyCode || 'USD';

  const convertedLentTotal = useMemo(
    () => lentDebts.reduce(
      (sum, d) => sum + convertAmount(d.remainingAmount, d.currencyCode, currency, rates), 0,
    ),
    [lentDebts, currency, rates],
  );
  const convertedBorrowedTotal = useMemo(
    () => borrowedDebts.reduce(
      (sum, d) => sum + convertAmount(d.remainingAmount, d.currencyCode, currency, rates), 0,
    ),
    [borrowedDebts, currency, rates],
  );

  // The month totals follow the account's financial month (ABA-778). They are
  // recomputed by the stores when rows change; a moved anchor (edited, or a
  // different account) changes the window without changing any row, so the
  // screen that shows them recomputes on it.
  const { anchorDay } = useFinancialMonth();
  useEffect(() => {
    recomputeExpenseTotals();
    recomputeIncomeTotals();
  }, [anchorDay]);

  useEffect(() => {
    if (currentAccountId) {
      // Only AccountSwitcher reloads the wallet on a switch; a switch from a
      // notification, a trip invite or the trip screen does not, and the focus
      // retry below skips a wallet that has pulled once — so the previous
      // account's balances stayed on the dashboard until a pull-to-refresh.
      if (walletLoadedFor() !== currentAccountId) void useWalletStore.getState().ensureWalletLoaded();
      hydrateTransactions().then(() => loadDebts());
      loadProfile();
      if (currentAccountType === 'investment') {
        loadInvestmentSummary();
      }
    }
  }, [currentAccountId, loadProfile, loadDebts, currentAccountType, loadInvestmentSummary]);

  // Refresh the alerts feed whenever the home tab regains focus (e.g. after
  // adding an expense and returning). The server creates anomaly alerts
  // asynchronously, so re-check once more shortly after to catch a fresh one
  // — this keeps the bell badge current without a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      if (!currentAccountId) return;
      loadAlerts();
      useInvitationStore.getState().loadInvitations();
      void useNotificationHistoryStore.getState().load();

      // Retry the two loads that have no other second chance, and ONLY when
      // the server has never answered for them this session (`lastPullAt ===
      // null`, which their own stores set exclusively on a successful pull).
      //
      // Without this a single failed request at startup was permanent until a
      // full page reload: nothing re-fetches `/budgets` or `/wallet/summary`
      // when you come back to the dashboard — measured, the return trip fires
      // `/tags`, `/expenses`, `/projects`, `/incomes` and `/alerts` and neither
      // of these two. On web that showed as the budget widget simply missing
      // (an empty budget store renders nothing) and wallet figures stuck on
      // whatever partial state existed, because there is no SQLite copy to fall
      // back on the way the phone has.
      //
      // Gated on `lastPullAt` rather than on "the list is empty" on purpose: an
      // account can legitimately have no budgets, and re-requesting on every
      // focus for that user would be a request per visit forever. Read through
      // `.getState()` so this effect keeps its current dependencies and does
      // not re-fire on unrelated store writes.
      const budgetState = useBudgetStore.getState();
      if (pullStampForAccount(budgetState.lastPullAt, budgetState.lastPullAccountId, currentAccountId) === null) {
        void useBudgetStore.getState().loadBudgets();
      }
      if (useWalletStore.getState().lastPullAt === null) {
        void useWalletStore.getState().ensureWalletLoaded();
      }
      // Same rule for categories, and the dashboard is the one screen that
      // needs it: the monthly-budget card renders category NAMES, but nothing
      // here loads categories — the app's other nine retry points all sit
      // behind a form or the analytics tab. Without this the budget card's
      // allocations read "Uncategorized" until the user happened to open one
      // of those screens. `isInitialized` is a truthful signal again now that
      // `loadCategories` no longer sets it after a failed fetch.
      if (!useCategoryStore.getState().isInitialized) {
        void useCategoryStore.getState().loadCategories();
      }

      const t = setTimeout(() => loadAlerts(), 2500);
      return () => clearTimeout(t);
    }, [loadAlerts, currentAccountId]),
  );

  const monthlyBudgetSummary = getMonthlyBudgetSummary();
  const totalBudget = monthlyBudgetSummary.totalAmount;
  const budgetSpent = monthlyBudgetSummary.totalSpent;
  const budgetUsedPercent = totalBudget > 0 ? (budgetSpent / totalBudget) * 100 : 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const promises: Promise<any>[] = [
        loadWallet(),
        loadRates(),
        loadProfile(),
        loadAlerts(),
        useInvitationStore.getState().loadInvitations(),
        useNotificationHistoryStore.getState().load(),
      ];
      if (currentAccountType === 'investment') {
        promises.push(loadInvestmentSummary());
      }
      await Promise.all([hydrateTransactions({ force: true }), ...promises]);
      await loadDebts();
    } finally {
      setRefreshing(false);
      setWidgetRefreshKey((k) => k + 1);
    }
  }, [loadWallet, loadRates, loadProfile, loadDebts, currentAccountType, loadInvestmentSummary, loadAlerts]);

  const remaining = totalBudget - budgetSpent;

  return {
    user,
    canEdit,
    currency,
    walletSummary,
    convertedIncomeTotal,
    convertedExpenseTotal,
    level,
    levelProgress,
    currentStreak,
    investmentSummary,
    lentDebts,
    borrowedDebts,
    convertedLentTotal,
    convertedBorrowedTotal,
    currentAccountType,
    widgetVisibility,
    widgetOrder,
    quickActionVisibility,
    quickActionOrder,
    unreadAlertCount,
    currentAccountId,
    monthlyBudgetSummary,
    totalBudget,
    budgetSpent,
    budgetUsedPercent,
    remaining,
    refreshing,
    widgetRefreshKey,
    onRefresh,
    safeToSpendData,
    hasSafeToSpend,
    rates,
  };
}

export type UseHomeScreenDataReturn = ReturnType<typeof useHomeScreenData>;
