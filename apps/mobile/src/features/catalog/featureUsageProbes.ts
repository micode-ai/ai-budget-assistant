import type { UsageProbe } from './featureRegistry';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useGoalStore } from '../../stores/goalStore';
import { useDebtStore } from '../../stores/debtStore';
import { useInstallmentStore } from '../../stores/installmentStore';
import { useUserSubscriptionStore } from '../../stores/userSubscriptionStore';
import { useShoppingListStore } from '../../stores/shoppingListStore';
import { useWalletStore } from '../../stores/walletStore';
import { useGroupStore } from '../../stores/groupStore';

/**
 * Yes/no reads of state the stores already hold. Run when the catalog opens, never on a hot path.
 * `userSubscriptionStore` is the user's tracked-subscription manager; `subscriptionStore` is our
 * own billing and must not be used here. Soft-deleted rows do not count.
 */
const PROBES: Record<UsageProbe, () => boolean> = {
  expenses: () => useExpenseStore.getState().expenses.some((e) => !e.isDeleted),
  receiptExpenses: () => useExpenseStore.getState().expenses.some((e) => !e.isDeleted && e.source === 'ocr'),
  voiceExpenses: () => useExpenseStore.getState().expenses.some((e) => !e.isDeleted && e.source === 'voice'),
  incomes: () => useIncomeStore.getState().incomes.some((i) => !i.isDeleted),
  budgets: () => useBudgetStore.getState().budgets.some((b) => !b.isDeleted),
  goals: () => useGoalStore.getState().goals.length > 0,
  debts: () => {
    const s = useDebtStore.getState();
    return s.lentDebts.length > 0 || s.borrowedDebts.length > 0;
  },
  installments: () => useInstallmentStore.getState().plans.some((p) => !p.service),
  trackedSubscriptions: () => useUserSubscriptionStore.getState().subscriptions.length > 0,
  // A list alone says nothing: the server creates an empty default list on first hydrate.
  shoppingItems: () => {
    const s = useShoppingListStore.getState();
    return s.items.length > 0 || s.lists.some((l) => (l.items?.length ?? 0) > 0);
  },
  walletBalances: () => useWalletStore.getState().walletBalances.some((w) => !w.isDeleted),
  groups: () => useGroupStore.getState().groups.length > 0,
  multiCurrencyExpenses: () =>
    new Set(
      useExpenseStore
        .getState()
        .expenses.filter((e) => !e.isDeleted && e.currencyCode)
        .map((e) => e.currencyCode)
    ).size > 1,
  recurringExpenses: () => useExpenseStore.getState().expenses.some((e) => !e.isDeleted && !!e.recurringId),
};

export function runUsageProbes(probes: readonly UsageProbe[]): Partial<Record<UsageProbe, boolean>> {
  const out: Partial<Record<UsageProbe, boolean>> = {};
  for (const p of probes) {
    try {
      out[p] = PROBES[p]();
    } catch {
      out[p] = false;
    }
  }
  return out;
}
