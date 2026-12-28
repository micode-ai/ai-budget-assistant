import { useAccountStore } from '@/stores/accountStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useWalletStore } from '@/stores/walletStore';
import { Platform } from 'react-native';
import { useBudgetStore } from '@/stores/budgetStore';
import { drainChildQueue } from '@/stores/childSync';
import { drainEntityQueue } from '@/stores/entityQueue';

/** The forced push + pull behind Settings → Data "Sync now" and the pending-sync chip. */
export async function runManualSync(): Promise<void> {
  await Promise.allSettled([
    // Refresh the account list from the server too — otherwise an account
    // joined server-side has no manual way to appear (the list is local-first).
    useAccountStore.getState().loadAccountsFromServer(),
    useExpenseStore.getState().loadExpenses({ force: true }),
    useIncomeStore.getState().loadIncomes({ force: true }),
    useCategoryStore.getState().loadCategories(),
    useWalletStore.getState().loadWallet(),
    useBudgetStore.getState().loadBudgets(),
    // Child costs (ABA-994), tags and projects push through the device queue; web has no queue.
    ...(Platform.OS !== 'web' && useAccountStore.getState().currentAccountId
      ? [drainEntityQueue(useAccountStore.getState().currentAccountId as string)]
      : []),
    ...(Platform.OS !== 'web' && useAccountStore.getState().currentAccountId
      ? [drainChildQueue(useAccountStore.getState().currentAccountId as string)]
      : []),
  ]);
}
