import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toIntlLocale } from '@budget/shared-utils';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { useCategoryStore } from '@/stores/categoryStore';
import { useWalletStore } from '@/stores/walletStore';
import { useBudgetStore } from '@/stores/budgetStore';
import { showAlert } from '@/utils/alert';

/** Same reload as switching accounts by hand. */
function reloadAccountData(): void {
  void Promise.all([
    hydrateTransactions(),
    useCategoryStore.getState().loadCategories(),
    useWalletStore.getState().loadWallet(),
    useBudgetStore.getState().loadBudgets(),
  ]).catch((e) => console.warn('[accounts] reload after a deleted account failed', e));
}

/**
 * Moves a member off a shared account its owner deleted, and says why.
 * The API answers `ACCOUNT_DELETED` for such an account; reloading the list drops it,
 * and the store then raises `deletedAccountNotice`.
 */
export function useDeletedAccountNotice(): void {
  const { t, i18n } = useTranslation();
  const notice = useAccountStore((s) => s.deletedAccountNotice);

  useEffect(() => {
    api.setAccountDeletedHandler(() => {
      // Many requests fail at once; `isLoading` is set synchronously, so one reload runs.
      const store = useAccountStore.getState();
      if (store.isLoading) return;
      const before = store.currentAccountId;
      // Also for the owner's other device, which gets no notice but is moved all the same.
      void store.loadAccountsFromServer().then(() => {
        if (useAccountStore.getState().currentAccountId !== before) reloadAccountData();
      });
    });
  }, []);

  useEffect(() => {
    if (!notice) return;
    useAccountStore.getState().clearDeletedAccountNotice();
    showAlert(
      t('accounts.deletedNoticeTitle'),
      t('accounts.deletedNoticeMessage', {
        name: notice.name,
        owner: notice.ownerName,
        date: new Date(notice.restorableUntil).toLocaleDateString(toIntlLocale(i18n.language), {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
        interpolation: { escapeValue: false },
      }),
    );
    // The notice can also come from a reload this hook did not start (cold start, push tap).
    reloadAccountData();
  }, [notice, t, i18n.language]);
}
