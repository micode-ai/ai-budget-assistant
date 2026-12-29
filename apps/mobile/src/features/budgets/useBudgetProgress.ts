import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useAccountStore } from '@/stores/accountStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { hydrateTransactions, useHydrationStore } from '@/stores/hydrateTransactions';
import { pullStampForAccount } from '@/features/dashboard/dataReadiness';
import { budgetProgressStatus, type BudgetProgressStatus } from './budgetProgressStatus';

/**
 * Call in every component that renders `getBudgetProgress`. It reads the expense and category
 * stores through `getState()`, so nothing else re-renders the caller when they change.
 */
export function useBudgetProgressInputs(): void {
  useExpenseStore((s) => s.expenses);
  useCategoryStore((s) => s.categories);
  useInstallmentStore((s) => s.plans);
  // The projection counts unpaid plan payments, so the plans are loaded once per account.
  const accountId = useAccountStore((s) => s.currentAccountId);
  useEffect(() => {
    const plans = useInstallmentStore.getState();
    if (accountId && plans.loadedAccountId !== accountId) void plans.loadPlans();
  }, [accountId]);
}

/** For a screen that can be opened directly: loads what progress is derived from (web only). */
export function useBudgetProgressStatus(): { status: BudgetProgressStatus; retry: () => void } {
  const isWeb = Platform.OS === 'web';
  const accountId = useAccountStore((s) => s.currentAccountId);
  const expensesPulled = useExpenseStore(
    (s) => pullStampForAccount(s.lastPullAt, s.lastPullAccountId, accountId) !== null,
  );
  const categoriesReady = useCategoryStore((s) => s.isInitialized);
  const hydrating = useHydrationStore((s) => s.isHydrating);
  const [attemptedFor, setAttemptedFor] = useState<string | null>(null);

  const load = useCallback(
    (force: boolean) => {
      if (!accountId) return;
      hydrateTransactions({ force })
        .catch((e) => console.warn('[budgets] transactions not loaded:', e instanceof Error ? e.message : String(e)))
        .finally(() => setAttemptedFor(accountId));
    },
    [accountId],
  );

  useEffect(() => {
    // Joins the pull already in flight, if there is one.
    if (isWeb && !expensesPulled) load(false);
  }, [isWeb, expensesPulled, load]);

  return {
    status: budgetProgressStatus({
      isWeb,
      expensesPulled,
      categoriesReady,
      hydrating,
      attempted: attemptedFor !== null && attemptedFor === accountId,
    }),
    retry: useCallback(() => load(true), [load]),
  };
}
