import { router } from 'expo-router';
import type { TFunction } from 'i18next';
import { showAlert } from '@/utils/alert';
import { api } from '@/services/api';

/** Members besides the owner; 0 when unknown, so the dialog never states a figure it has not got. */
async function countOtherMembers(accountId: string): Promise<number> {
  const timeout = new Promise<number>((resolve) => setTimeout(() => resolve(0), 3000));
  const count = api
    .getMembers(accountId)
    .then((members) => Math.max(0, members.length - 1))
    .catch(() => 0);
  return Promise.race([count, timeout]);
}

/** The one delete-account confirmation: says how long it can be undone and offers an export first. */
export async function confirmDeleteAccount(
  t: TFunction,
  accountId: string,
  name: string,
  onDelete: () => Promise<void>,
): Promise<void> {
  const others = await countOtherMembers(accountId);
  const message = t('accounts.deleteConfirmMessage', { name });
  const told = others > 0 ? `\n\n${t('accounts.deleteConfirmMembers', { total: others })}` : '';
  showAlert(t('accounts.deleteConfirm'), message + told, [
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
