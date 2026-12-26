import type { TFunction } from 'i18next';
import { showAlert } from '@/utils/alert';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { reloadAccountData } from '@/stores/switchAccountAndReload';

/** The one archive confirmation. The default account is refused up front, as the server does. */
export function confirmArchiveAccount(t: TFunction, accountId: string, name: string, onDone: () => void): void {
  if (useAuthStore.getState().user?.defaultAccountId === accountId) {
    showAlert(t('accounts.archiveAccount'), t('accounts.archiveDefaultBlocked'));
    return;
  }
  showAlert(t('accounts.archiveConfirm'), t('accounts.archiveConfirmMessage', { name }), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('accounts.archiveAction'),
      onPress: async () => {
        try {
          const wasCurrent = useAccountStore.getState().currentAccountId === accountId;
          await useAccountStore.getState().archiveAccount(accountId);
          onDone();
          if (wasCurrent) await reloadAccountData();
        } catch (e) {
          showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
        }
      },
    },
  ]);
}
