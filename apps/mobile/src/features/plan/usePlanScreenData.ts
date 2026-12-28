import { useCallback, useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type { Budget, DebtSummary, InstallmentPlan, SavingsGoal, UserSubscription, WishlistItem } from '@budget/shared-types';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useBudgetStore } from '@/stores/budgetStore';
import { useDebtStore } from '@/stores/debtStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useGoalStore } from '@/stores/goalStore';
import { useHydrationStore } from '@/stores/hydrateTransactions';
import { useIncomeStore } from '@/stores/incomeStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import { useGroupStore } from '@/stores/groupStore';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { usePurchaseRequestStore } from '@/stores/purchaseRequestStore';
import { useFinancialMonth } from '@/hooks/useFinancialMonth';
import { pullStampForAccount } from '@/features/dashboard/dataReadiness';
import { useFeatureContext } from '@/features/catalog/useFeatureContext';
import { FEATURE_REGISTRY, type FeatureEntry } from '@/features/catalog/featureRegistry';
import {
  budgetsLoadedAccount,
  getPlanTimeoutsVersion,
  planAttempted,
  planTimedOut,
  subscribePlanTimeouts,
} from './planLoader';
import { buildPlan, debtsSectionState, sectionState, storeOutcome, type PlanSectionId, type SectionState } from './planSections';
import {
  activeGoals,
  budgetsClosestToLimit,
  closeOutEmphasised,
  debtOverview,
  groupRows,
  hasPendingPurchaseRequests,
  nextRenewals,
  planShoppingList,
  purchaseRequestRows,
  shoppingRows,
  wishlistPreview,
  type DebtOverview,
  type GroupRow,
  type PurchaseRequestRow,
} from './planSummaries';
import { usePlanData } from './usePlanData';

/** Plan has no flagged entry today; probe flags only if one appears, so Plan fires no extra request. */
const PLAN_NEEDS_FLAG_PROBES = FEATURE_REGISTRY.some(
  (e) => e.group === 'plan' && (e.when ?? []).some((c) => typeof c === 'object'),
);

export interface PlanBudgetRow {
  budget: Budget;
  id: string;
  spent: number;
  limit: number;
  percent: number;
}

export interface PlanNextPayment {
  kind: 'debt' | 'installment';
  name: string;
  date: string;
  overdue: boolean;
  amount: number;
  currencyCode: string;
  href: string;
}

export interface PlanDebts {
  overview: DebtOverview;
  /** The user's display currency, the one `overview`'s totals are in (as on the debts screen). */
  currencyCode: string;
  next: PlanNextPayment | null;
}

export interface PlanScreenData {
  sections: PlanSectionId[];
  tools: FeatureEntry[];
  state: Record<PlanSectionId, SectionState>;
  canEdit: boolean;
  currentAccountId: string | null;
  refreshing: boolean;
  /** Pull-to-refresh and the sections' retry rows: reloads every planning store, in sequence. */
  onRefresh: () => void;
  budgets: PlanBudgetRow[];
  goals: SavingsGoal[];
  debts: PlanDebts;
  subscriptions: UserSubscription[];
  wishlist: WishlistItem[];
  /** The active shopping list's first unchecked items. */
  shopping: { id: string; name: string }[];
  /** Pending requests, the ones awaiting my vote first. */
  purchaseRequests: PurchaseRequestRow[];
  /** Up to three active groups with my balance. */
  groups: GroupRow[];
  /**
   * This account's own loaded request list has a pending request (`hasPendingPurchaseRequests`).
   * Drives the purchase-requests header dot; false until the list is stamped for this account.
   */
  purchaseRequestsPending: boolean;
  closeOutNow: boolean;
}

function nextPayment(
  next: DebtOverview['next'],
  lent: DebtSummary[],
  borrowed: DebtSummary[],
  plans: InstallmentPlan[],
): PlanNextPayment | null {
  if (!next) return null;
  if (next.kind === 'installment') {
    const plan = plans.find((p) => p.id === next.id);
    if (!plan) return null;
    const payment = plan.payments
      .filter((p) => p.status === 'pending')
      .sort((a, b) => a.seq - b.seq)[0];
    return {
      kind: 'installment',
      name: plan.name,
      date: next.date,
      overdue: next.overdue,
      amount: payment?.amount ?? plan.remainingAmount,
      currencyCode: plan.currencyCode,
      href: `/installments/${encodeURIComponent(plan.id)}`,
    };
  }
  const isLent = lent.some((d) => d.id === next.id);
  const debt = (isLent ? lent : borrowed).find((d) => d.id === next.id);
  if (!debt) return null;
  return {
    kind: 'debt',
    name: debt.contactName,
    date: next.date,
    overdue: next.overdue,
    amount: debt.remainingAmount,
    currencyCode: debt.currencyCode,
    // A lent debt is an expense, a borrowed one an income — the debts screen opens them the same way.
    href: `/${isLent ? 'expense' : 'income'}/${encodeURIComponent(debt.id)}`,
  };
}

/**
 * The ONE data hook of the Plan tab: called in `PlanView` / `PlanView.web` above the width split
 * and passed down, so `PlanMobile` and `PlanDesktop` read the same thing and a resize never
 * remounts it. Loads go through `usePlanData` (once per account per session, sequential).
 */
export function usePlanScreenData(): PlanScreenData {
  const { refresh } = usePlanData();
  const { visible, currentAccountId } = useFeatureContext({ probeFlags: PLAN_NEEDS_FLAG_PROBES });
  const canEdit = useAccountStore((s) => s.canEdit());
  const accountId = currentAccountId ?? '';
  const isWeb = Platform.OS === 'web';

  // Web has no local mirror: budget progress and debts are derived from the transaction pull.
  const expensesPulled = useExpenseStore(
    (s) => !isWeb || pullStampForAccount(s.lastPullAt, s.lastPullAccountId, currentAccountId) !== null,
  );
  const incomesPulled = useIncomeStore(
    (s) => !isWeb || pullStampForAccount(s.lastPullAt, s.lastPullAccountId, currentAccountId) !== null,
  );
  const transactionsPulled = expensesPulled && incomesPulled;
  const hydrating = useHydrationStore((s) => s.isHydrating);

  // Budgets
  const budgetList = useBudgetStore((s) => s.budgets);
  const budgetsLoading = useBudgetStore((s) => s.isLoading);
  const budgetsFailed = useBudgetStore((s) => s.errorAccountId === currentAccountId && currentAccountId !== null);
  const budgetsLoaded = useBudgetStore((s) => budgetsLoadedAccount(isWeb, accountId, s) === accountId && accountId !== '');
  const getBudgetProgress = useBudgetStore((s) => s.getBudgetProgress);
  // Re-render when expenses change, as the budgets screen does.
  useBudgetStore((s) => s.getBudgetVersion());

  // Goals
  const goalList = useGoalStore((s) => s.goals);
  const goalsLoading = useGoalStore((s) => s.isLoading);
  const goalsLoaded = useGoalStore((s) => s.loadedAccountId === currentAccountId && currentAccountId !== null);
  const goalsFailed = useGoalStore((s) => s.errorAccountId === currentAccountId && currentAccountId !== null);

  // Debts and instalments
  const lent = useDebtStore((s) => s.lentDebts);
  const borrowed = useDebtStore((s) => s.borrowedDebts);
  const debtsLoading = useDebtStore((s) => s.isLoading);
  const debtsLoaded = useDebtStore((s) => s.loadedAccountId === currentAccountId && currentAccountId !== null);
  const debtsError = useDebtStore((s) => s.error !== null);
  const plans = useInstallmentStore((s) => s.plans);
  const plansStatus = useInstallmentStore((s) => s.status);
  const plansAccount = useInstallmentStore((s) => s.loadedAccountId);
  const userCurrency = useAuthStore((s) => s.user?.currencyCode || 'USD');
  const rates = useExchangeRateStore((s) => s.rates);

  // Subscriptions
  const subscriptionList = useUserSubscriptionStore((s) => s.subscriptions);
  const subsLoading = useUserSubscriptionStore((s) => s.isLoading);
  const subsLoaded = useUserSubscriptionStore((s) => s.loadedAccountId === currentAccountId && currentAccountId !== null);
  const subsFailed = useUserSubscriptionStore((s) => s.errorAccountId === currentAccountId && currentAccountId !== null);

  // Wishlist
  const wishlistItems = useWishlistStore((s) => s.summary?.items);
  const wishlistLoading = useWishlistStore((s) => s.isLoading);
  const wishlistLoaded = useWishlistStore((s) => s.loaded && s.accountId === currentAccountId && currentAccountId !== null);
  const wishlistError = useWishlistStore((s) => s.error !== null);

  // Shopping list (account-scoped; its stamp is the account whose lists it holds)
  const shoppingLists = useShoppingListStore((s) => s.lists);
  const shoppingActiveListId = useShoppingListStore((s) => s.activeListId);
  const shoppingLoading = useShoppingListStore((s) => s.isLoading);
  const shoppingLoaded = useShoppingListStore((s) => s.loadedAccountId === currentAccountId && currentAccountId !== null);
  const shoppingError = useShoppingListStore((s) => s.error !== null);

  // Purchase requests (shared accounts; no error flag — a settled attempt without a stamp is a failure)
  const requestList = usePurchaseRequestStore((s) => s.requests);
  const requestsLoading = usePurchaseRequestStore((s) => s.isLoading);
  const requestsLoaded = usePurchaseRequestStore(
    (s) => s.loadedAccountId === currentAccountId && currentAccountId !== null,
  );
  const userId = useAuthStore((s) => s.user?.id ?? null);

  // Groups (not account-scoped: loaded for the signed-in user)
  const groupList = useGroupStore((s) => s.groups);
  const groupsLoading = useGroupStore((s) => s.isLoading);
  const groupsLoaded = useGroupStore((s) => userId !== null && s.loadedForUserId === userId);
  const groupsError = useGroupStore((s) => s.error !== null);

  const { anchorDay } = useFinancialMonth();
  // Re-render when a load times out (the marks are module state).
  useSyncExternalStore(subscribePlanTimeouts, getPlanTimeoutsVersion, getPlanTimeoutsVersion);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refresh().finally(() => setRefreshing(false));
  }, [refresh]);

  const { sections, tools } = buildPlan(visible);
  const today = new Date();
  const attempted = (key: Parameters<typeof planAttempted>[1]) => accountId !== '' && planAttempted(accountId, key);
  const timedOut = (key: Parameters<typeof planTimedOut>[1]) => accountId !== '' && planTimedOut(accountId, key);
  // These stores carry no account on their error: it is this account's only once Plan attempted
  // the load during this visit (each load clears the previous error when it starts).
  const debtsFailed = debtsError && attempted('debts');
  const wishlistFailed = wishlistError && attempted('wishlist');
  const shoppingFailed = shoppingError && attempted('shopping');
  const groupsFailed = groupsError && attempted('groups');

  // Budgets: closest to their limit first.
  const visibleBudgets = budgetList.filter((b) => !b.isDeleted && b.accountId === currentAccountId);
  const budgets = budgetsClosestToLimit(
    visibleBudgets.map((budget) => {
      const progress = getBudgetProgress(budget.id);
      return {
        budget,
        id: budget.id,
        spent: progress?.spent ?? 0,
        limit: progress?.limit ?? budget.amount,
        percent: progress?.percentageUsed ?? 0,
      };
    }),
  );
  const budgetsOutcome = storeOutcome({
    loaded: budgetsLoaded && transactionsPulled,
    loading: budgetsLoading || hydrating,
    failed: budgetsFailed,
    attempted: attempted('budgets'),
    timedOut: timedOut('budgets'),
  });

  const goals = activeGoals(goalList);
  const goalsOutcome = storeOutcome({
    loaded: goalsLoaded,
    loading: goalsLoading,
    failed: goalsFailed,
    attempted: attempted('goals'),
    timedOut: timedOut('goals'),
  });

  const plansForAccount = plansAccount === currentAccountId ? plans : [];
  const overview = debtOverview(lent, borrowed, plansForAccount, today, (amount, code) =>
    convertAmount(amount, code, userCurrency, rates),
  );
  const debtRowCount =
    [...lent, ...borrowed].filter((d) => d.status !== 'paid').length +
    plansForAccount.filter((p) => p.status === 'active').length;
  const debtsOutcome = storeOutcome({
    loaded: debtsLoaded && transactionsPulled,
    loading: debtsLoading || hydrating,
    failed: debtsFailed,
    attempted: attempted('debts'),
    timedOut: timedOut('debts'),
  });
  const plansOutcome = storeOutcome({
    loaded: plansStatus === 'ready' && plansAccount === currentAccountId,
    loading: plansStatus === 'loading',
    failed: plansStatus === 'error' && plansAccount === currentAccountId,
    attempted: attempted('installments'),
    timedOut: timedOut('installments'),
  });

  const subscriptions = nextRenewals(subscriptionList, today);
  const subsOutcome = storeOutcome({
    loaded: subsLoaded,
    loading: subsLoading,
    failed: subsFailed,
    attempted: attempted('subscriptions'),
    timedOut: timedOut('subscriptions'),
  });

  const wishlist = wishlistPreview(wishlistItems ?? []);
  const wishlistOutcome = storeOutcome({
    loaded: wishlistLoaded,
    loading: wishlistLoading,
    failed: wishlistFailed,
    attempted: attempted('wishlist'),
    timedOut: timedOut('wishlist'),
  });

  // Not the store's `items`: those follow the device-wide active pointer, stale after a switch.
  const shopping = shoppingLoaded ? shoppingRows(planShoppingList(shoppingLists, shoppingActiveListId)?.items ?? []) : [];
  const shoppingOutcome = storeOutcome({
    loaded: shoppingLoaded,
    loading: shoppingLoading,
    failed: shoppingFailed,
    attempted: attempted('shopping'),
    timedOut: timedOut('shopping'),
  });

  const purchaseRequests = requestsLoaded ? purchaseRequestRows(requestList, userId) : [];
  const requestsOutcome = storeOutcome({
    loaded: requestsLoaded,
    loading: requestsLoading,
    failed: false,
    attempted: attempted('purchaseRequests'),
    timedOut: timedOut('purchaseRequests'),
  });

  const groups = groupsLoaded ? groupRows(groupList) : [];
  const groupsOutcome = storeOutcome({
    loaded: groupsLoaded,
    loading: groupsLoading,
    failed: groupsFailed,
    attempted: attempted('groups'),
    timedOut: timedOut('groups'),
  });

  const state: Record<PlanSectionId, SectionState> = {
    budgets: sectionState({ ...budgetsOutcome, count: budgets.length }),
    goals: sectionState({ ...goalsOutcome, count: goals.length }),
    debts: debtsSectionState({
      // A timed-out store is not "loading" any more, or the other store's state would wait on it.
      debts: { ...debtsOutcome, loading: (debtsLoading || hydrating) && !timedOut('debts') },
      plans: { ...plansOutcome, loading: plansStatus === 'loading' && !timedOut('installments') },
      rowCount: debtRowCount,
    }),
    subscriptions: sectionState({ ...subsOutcome, count: subscriptions.length }),
    wishlist: sectionState({ ...wishlistOutcome, count: wishlist.length }),
    groups: sectionState({ ...groupsOutcome, count: groups.length }),
    shopping: sectionState({ ...shoppingOutcome, count: shopping.length }),
    'purchase-requests': sectionState({ ...requestsOutcome, count: purchaseRequests.length }),
    'close-out': 'rows',
  };

  return {
    sections,
    tools,
    state,
    canEdit,
    currentAccountId,
    refreshing,
    onRefresh,
    budgets,
    goals,
    debts: {
      overview,
      currencyCode: userCurrency,
      next: nextPayment(overview.next, lent, borrowed, plansForAccount),
    },
    subscriptions,
    wishlist,
    shopping,
    purchaseRequests,
    groups,
    purchaseRequestsPending: hasPendingPurchaseRequests(requestList, requestsLoaded),
    closeOutNow: closeOutEmphasised(today, anchorDay),
  };
}
