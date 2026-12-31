import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { formatCurrency } from '@budget/shared-utils';
import type { Currency } from '@budget/shared-types';
import i18n from '@/i18n';
import { useCaptureToastStore } from '@/stores/captureToastStore';
import { usePrivacyStore } from '@/stores/privacyStore';

/** Its own quiet channel: the bank's push has just made the sound. */
const CHANNEL_ID = 'capture';

/**
 * Tells the user a bank push became an expense (ABA-1127). With the app open, a message inside it;
 * in the background, a silent system notification; without the notification permission the message
 * waits for the app to be opened. Never throws: the expense is already saved.
 */
export async function confirmCapture(expense: {
  id: string;
  accountId: string;
  amount: number;
  currencyCode: string;
  description?: string;
}): Promise<void> {
  // "Hide amounts" covers this message too.
  const amount = usePrivacyStore.getState().privacyMode
    ? null
    : formatCurrency(expense.amount, expense.currencyCode as Currency);
  const label = [amount, expense.description].filter(Boolean).join(' · ');
  const toast = { expenseId: expense.id, accountId: expense.accountId, label };
  if (AppState.currentState === 'background' && (await notify(toast))) return;
  useCaptureToastStore.getState().add(toast);
}

async function notify(toast: { expenseId: string; accountId: string; label: string }): Promise<boolean> {
  try {
    if ((await Notifications.getPermissionsAsync()).status !== 'granted') return false;
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t('autoCapture.title'),
      importance: Notifications.AndroidImportance.LOW,
    });
    await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('autoCapture.recorded'),
        body: toast.label,
        data: { type: 'notification_capture', expenseId: toast.expenseId, accountId: toast.accountId },
      },
      trigger: { channelId: CHANNEL_ID },
    });
    return true;
  } catch (e) {
    console.warn('[NotificationCapture] Could not notify about a capture:', e);
    return false;
  }
}
