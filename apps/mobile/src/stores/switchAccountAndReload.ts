import { useAccountStore } from './accountStore';
import { hydrateTransactions } from './hydrateTransactions';
import { useCategoryStore } from './categoryStore';
import { useWalletStore } from './walletStore';
import { useBudgetStore } from './budgetStore';

/** Reloads what the screens show for the selected account, as the account switcher does. */
export async function reloadAccountData(): Promise<void> {
  await Promise.all([
    hydrateTransactions(),
    useCategoryStore.getState().loadCategories(),
    useWalletStore.getState().loadWallet(),
    useBudgetStore.getState().loadBudgets(),
  ]);
}

export async function switchAccountAndReload(accountId: string): Promise<void> {
  await useAccountStore.getState().switchAccount(accountId);
  await reloadAccountData();
}
