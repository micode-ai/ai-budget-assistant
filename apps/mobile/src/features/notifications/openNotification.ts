import type { UserNotification } from '@budget/shared-types';
import { openNotificationData } from '@/services/notifications';
import { useAccountStore } from '@/stores/accountStore';
import { switchAccountAndReload } from '@/stores/switchAccountAndReload';
import { useNotificationHistoryStore } from '@/stores/notificationHistoryStore';

/**
 * A tap on a history entry: opens what the push would have opened. Unlike a fresh push, the entry
 * may be weeks old and about another account, so that account is selected first.
 */
export async function openNotification(notification: UserNotification): Promise<void> {
  useNotificationHistoryStore.getState().markRead(notification.id);
  const { accountId } = notification;
  const { currentAccountId, accounts } = useAccountStore.getState();
  if (accountId && accountId !== currentAccountId && accounts.some((a) => a.id === accountId)) {
    try {
      await switchAccountAndReload(accountId);
    } catch (e) {
      console.warn('Failed to switch account for a notification:', e);
    }
  }
  openNotificationData(notification.data);
}
