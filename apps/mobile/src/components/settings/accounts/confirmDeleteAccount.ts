import { router } from 'expo-router';
import type { TFunction } from 'i18next';
import { showAlert } from '@/utils/alert';

/** The one delete-account confirmation: says how long it can be undone and offers an export first. */
export function confirmDeleteAccount(t: TFunction, name: string, onDelete: () => Promise<void>): void {
  showAlert(t('accounts.deleteConfirm'), t('accounts.deleteConfirmMessage', { name }), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('accounts.exportFirst'), onPress: () => router.push('/settings/data') },
    {
      text: t('common.delete'),
      style: 'destructive',
      onPress: async () => {
        try {
          await onDelete();
        } catch (e) {
          showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
        }
      },
    },
  ]);
}
