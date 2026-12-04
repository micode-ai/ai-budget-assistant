// The stores form an import cycle (expenseStore -> accountStore -> authStore -> ... -> exchangeRateStore
// -> expenseStore) that only resolves when authStore is entered first, as it is in the real app.
import '../../../stores/authStore';
import { runUsageProbes } from '../featureUsageProbes';
import { useExpenseStore } from '../../../stores/expenseStore';
import { useIncomeStore } from '../../../stores/incomeStore';
import { useBudgetStore } from '../../../stores/budgetStore';
import { useGoalStore } from '../../../stores/goalStore';
import { useDebtStore } from '../../../stores/debtStore';
import { useInstallmentStore } from '../../../stores/installmentStore';
import { useUserSubscriptionStore } from '../../../stores/userSubscriptionStore';
import { useShoppingListStore } from '../../../stores/shoppingListStore';
import { useWalletStore } from '../../../stores/walletStore';
import { useGroupStore } from '../../../stores/groupStore';
import type { UsageProbe } from '../featureRegistry';

const ALL: UsageProbe[] = [
  'expenses', 'receiptExpenses', 'voiceExpenses', 'incomes', 'budgets', 'goals', 'debts',
  'installments', 'trackedSubscriptions', 'shoppingItems', 'walletBalances', 'groups',
];

function resetAll() {
  useExpenseStore.setState({ expenses: [] });
  useIncomeStore.setState({ incomes: [] });
  useBudgetStore.setState({ budgets: [] });
  useGoalStore.setState({ goals: [] });
  useDebtStore.setState({ lentDebts: [], borrowedDebts: [] });
  useInstallmentStore.setState({ plans: [] });
  useUserSubscriptionStore.setState({ subscriptions: [] });
  useShoppingListStore.setState({ lists: [], items: [] });
  useWalletStore.setState({ walletBalances: [] });
  useGroupStore.setState({ groups: [] });
}

beforeEach(resetAll);

describe('runUsageProbes', () => {
  it('is all false with empty stores', () => {
    const r = runUsageProbes(ALL);
    for (const p of ALL) expect(r[p]).toBe(false);
  });

  it('one expense -> expenses true, receipt/voice false', () => {
    useExpenseStore.setState({ expenses: [{ id: '1', source: 'manual', isDeleted: false } as never] });
    const r = runUsageProbes(ALL);
    expect(r.expenses).toBe(true);
    expect(r.receiptExpenses).toBe(false);
    expect(r.voiceExpenses).toBe(false);
  });

  it('receipt and voice sources', () => {
    useExpenseStore.setState({
      expenses: [
        { id: '1', source: 'ocr', isDeleted: false } as never,
        { id: '2', source: 'voice', isDeleted: false } as never,
      ],
    });
    const r = runUsageProbes(['receiptExpenses', 'voiceExpenses']);
    expect(r.receiptExpenses).toBe(true);
    expect(r.voiceExpenses).toBe(true);
  });

  it('a deleted expense does not count', () => {
    useExpenseStore.setState({ expenses: [{ id: '1', source: 'ocr', isDeleted: true } as never] });
    expect(runUsageProbes(['expenses', 'receiptExpenses'])).toEqual({ expenses: false, receiptExpenses: false });
  });

  it('only returns requested probes, as booleans', () => {
    useGoalStore.setState({ goals: [{ id: 'g' } as never] });
    expect(runUsageProbes(['goals'])).toEqual({ goals: true });
  });

  it('installments and tracked subscriptions', () => {
    expect(runUsageProbes(['installments', 'trackedSubscriptions'])).toEqual({ installments: false, trackedSubscriptions: false });
    useInstallmentStore.setState({ plans: [{ id: 'p' } as never] });
    useUserSubscriptionStore.setState({ subscriptions: [{ id: 's' } as never] });
    expect(runUsageProbes(['installments', 'trackedSubscriptions'])).toEqual({ installments: true, trackedSubscriptions: true });
  });

  it('debts count lent or borrowed', () => {
    useDebtStore.setState({ borrowedDebts: [{ id: 'd' } as never] });
    expect(runUsageProbes(['debts']).debts).toBe(true);
  });
});

describe('shoppingItems probe', () => {
  beforeEach(resetAll);

  it('an empty default list (the server creates one on first hydrate) is not "used"', () => {
    useShoppingListStore.setState({ lists: [{ id: 'l', isDefault: true, items: [] } as never], items: [] });
    expect(runUsageProbes(['shoppingItems'])).toEqual({ shoppingItems: false });
  });

  it('an item on any held list is "used", active list or not', () => {
    useShoppingListStore.setState({
      lists: [{ id: 'l1', items: [] } as never, { id: 'l2', items: [{ id: 'i' }] } as never],
      items: [],
    });
    expect(runUsageProbes(['shoppingItems'])).toEqual({ shoppingItems: true });
  });
});
