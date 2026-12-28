import { useBudgetStore } from './budgetStore';
import { useExpenseStore } from './expenseStore';
import { useIncomeStore } from './incomeStore';
import { useTagStore } from './tagStore';
import { useWalletStore } from './walletStore';

/** Pulls the account again after an unlock (the expense pull also reloads categories and projects). */
export function reloadDecrypted(): void {
  const pulls: [string, () => Promise<unknown>][] = [
    ['expenses', () => useExpenseStore.getState().loadExpenses({ force: true })],
    ['incomes', () => useIncomeStore.getState().loadIncomes({ force: true })],
    ['budgets', () => useBudgetStore.getState().loadBudgets()],
    ['tags', () => useTagStore.getState().loadTags()],
    ['wallet', () => useWalletStore.getState().loadWallet()],
  ];
  for (const [what, pull] of pulls) {
    pull().catch((e) => console.warn(`[reloadDecrypted] ${what}:`, e instanceof Error ? e.message : String(e)));
  }
}
