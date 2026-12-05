import { useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import { useAccountStore } from '@/stores/accountStore';
import { useBudgetStore } from '@/stores/budgetStore';
import { useDebtStore } from '@/stores/debtStore';
import { useGoalStore } from '@/stores/goalStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import { useAuthStore } from '@/stores/authStore';
import { useGroupStore } from '@/stores/groupStore';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { usePurchaseRequestStore } from '@/stores/purchaseRequestStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import {
  PLAN_LOAD_TIMEOUT_MS,
  PLAN_STORE_ORDER,
  planRunner,
  budgetsLoadedAccount,
  groupsLoadedAccount,
  claimPlanAttempts,
  clearPlanTimeouts,
  markPlanTimedOut,
  planLoadsDue,
  type PlanStoreKey,
} from './planLoader';
import { settleWithin } from './planRunner';

/** Exported for tests only. */
export const PLAN_LOADERS: Record<PlanStoreKey, () => Promise<void>> = {
  // Web: the budgets section is gated on the transaction pull too (progress is derived from it),
  // so the pull lands first, as for debts — else web flashes retry before step 3 pulls. No force:
  // a refresh has already forced it, and this joins an in-flight pull or skips inside its window.
  // Not on native: there the section reads SQLite, and native `loadExpenses` awaits its server
  // pull, which has no timeout — awaiting it here would make budgets wait on the network again.
  budgets: async () => {
    if (Platform.OS === 'web') await hydrateTransactions();
    await useBudgetStore.getState().loadBudgets();
  },
  goals: () => useGoalStore.getState().loadGoals(),
  // Web derives debts from the in-memory transaction lists, so the transaction pull must land
  // first — as on Home. No force: joins an in-flight pull or skips inside its window. Native reads
  // debts from SQLite, and native `loadExpenses` awaits a server pull with no timeout: awaiting it
  // there would hold debts on the network and flip the section to retry at the timeout.
  debts: async () => {
    if (Platform.OS === 'web') await hydrateTransactions();
    await useDebtStore.getState().loadDebts();
  },
  installments: () => useInstallmentStore.getState().loadPlans(),
  subscriptions: () => useUserSubscriptionStore.getState().loadSubscriptions(),
  wishlist: () => useWishlistStore.getState().load(),
  groups: () => useGroupStore.getState().loadGroups(),
  shopping: () => useShoppingListStore.getState().hydrate(),
  // Purchase requests exist on shared accounts only (the catalog hides the section on a personal
  // one), so a personal account makes no request. Unfiltered: the section needs pending ones and
  // a filtered load would not stamp the store.
  purchaseRequests: async () => {
    if (useAccountStore.getState().currentAccount()?.type === 'personal') return;
    await usePurchaseRequestStore.getState().loadRequests();
  },
};

/** Which account each store last loaded successfully, read from the live stores. */
function readLoaded(accountId: string): Record<PlanStoreKey, string | null> {
  const installments = useInstallmentStore.getState();
  const wishlist = useWishlistStore.getState();
  const budgetsLoaded = budgetsLoadedAccount(Platform.OS === 'web', accountId, useBudgetStore.getState());
  return {
    budgets: budgetsLoaded,
    goals: useGoalStore.getState().loadedAccountId,
    debts: useDebtStore.getState().loadedAccountId,
    installments: installments.status === 'ready' ? installments.loadedAccountId : null,
    subscriptions: useUserSubscriptionStore.getState().loadedAccountId,
    wishlist: wishlist.loaded ? wishlist.accountId : null,
    groups: groupsLoadedAccount(accountId, useAuthStore.getState().user?.id, useGroupStore.getState().loadedForUserId),
    shopping: useShoppingListStore.getState().loadedAccountId,
    purchaseRequests: usePurchaseRequestStore.getState().loadedAccountId,
  };
}

async function runLoads(accountId: string, keys: PlanStoreKey[], isCurrent: () => boolean): Promise<void> {
  for (const key of keys) {
    // Stop if superseded (newer run, logout) or the user switched account.
    if (!isCurrent() || useAccountStore.getState().currentAccountId !== accountId) return;
    claimPlanAttempts(accountId).add(`${accountId}:${key}`);
    clearPlanTimeouts(accountId, key);
    // No HTTP timeout exists, so a hung load must not hold the run for ever. A timed-out key is
    // recorded so its section offers retry instead of skeletoning until a reload.
    const settled = await settleWithin(
      Promise.resolve()
        .then(() => PLAN_LOADERS[key]())
        .catch((e) => console.warn(`Plan tab: failed to load ${key}`, e)),
      PLAN_LOAD_TIMEOUT_MS,
    );
    if (!settled) markPlanTimedOut(accountId, key);
  }
}

/** Loads the planning stores one after another (never in parallel: single SQLite connection). */
export function usePlanData(): { refresh: () => Promise<void> } {
  const accountId = useAccountStore((s) => s.currentAccountId);

  useEffect(() => {
    if (!accountId) return;
    // Due keys are computed when the run starts, after any earlier run has settled; errors are
    // caught by the runner so nothing becomes an unhandled rejection.
    void planRunner.enqueue((isCurrent) => {
      if (useAccountStore.getState().currentAccountId !== accountId) return Promise.resolve();
      const due = planLoadsDue(accountId, readLoaded(accountId), claimPlanAttempts(accountId));
      return runLoads(accountId, due, isCurrent);
    });
  }, [accountId]);

  const refresh = useCallback(() => {
    return planRunner.enqueue(async (isCurrent) => {
      const current = useAccountStore.getState().currentAccountId;
      if (!current) return;
      claimPlanAttempts(current);
      clearPlanTimeouts(current);
      // A failed transaction pull would otherwise leave budgets and debts on retry for ever.
      await settleWithin(
        hydrateTransactions({ force: true }).catch((e) => console.warn('Plan tab: transaction refresh failed', e)),
        PLAN_LOAD_TIMEOUT_MS,
      );
      if (!isCurrent() || useAccountStore.getState().currentAccountId !== current) return;
      await runLoads(current, [...PLAN_STORE_ORDER], isCurrent);
    });
  }, []);

  return { refresh };
}
