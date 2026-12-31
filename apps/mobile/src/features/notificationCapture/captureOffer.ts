import { Platform } from 'react-native';
import { router } from 'expo-router';
import { MMKV } from 'react-native-mmkv';
import i18n from '@/i18n';
import { isEnabled } from '@/services/notificationCapture';
import { trackAction } from '@/services/telemetry';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { showAlert } from '@/utils/alert';
import { offerNotifications } from '@/features/notifications/notificationOffer';
import { shouldOfferCapture } from './shouldOfferCapture';

/** Lets the screen that was just closed settle before the question appears. */
const SETTLE_MS = 900;

// Opened on first use: a store opened while the module loads breaks every test that imports it.
let mmkv: MMKV | null = null;
const storage = () => (mmkv ??= new MMKV({ id: 'capture-offer' }));
const offeredKey = (userId: string) => `offered:${userId}`;
const enabledKey = (userId: string) => `enabled:${userId}`;

/**
 * Offers bank-notification capture once per user, after a saved expense (ABA-1127). A "yes" opens the
 * settings screen, which explains the feature and leads to the system permission.
 * Resolves to whether the question is going to appear. Never throws.
 */
async function offerCapture(): Promise<boolean> {
  try {
    if (Platform.OS !== 'android') return false;
    const user = useAuthStore.getState().user;
    if (!user) return false;
    const store = storage();
    const due = shouldOfferCapture({
      isAndroid: true,
      canEdit: useAccountStore.getState().canEdit(),
      currencyCode: user.currencyCode,
      alreadyOffered: store.getBoolean(offeredKey(user.id)) ?? false,
      inUse: useExpenseStore.getState().expenses.some((e) => e.source === 'notification') || (await isEnabled()),
    });
    if (!due) return false;
    setTimeout(() => {
      store.set(offeredKey(user.id), true);
      trackAction('notification_capture', 'started');
      showAlert(i18n.t('autoCapture.offerTitle'), i18n.t('autoCapture.offerBody'), [
        { text: i18n.t('notificationOffer.later'), style: 'cancel' },
        { text: i18n.t('autoCapture.offerSetUp'), onPress: () => router.push('/settings/auto-capture' as never) },
      ]);
    }, SETTLE_MS);
    return true;
  } catch (e) {
    console.warn('[NotificationCapture] Could not offer capture:', e);
    return false;
  }
}

/**
 * The one question after a saved expense: capture first, and the notification permission only when
 * capture is not due, so the two never appear together. Same contract as `offerNotifications`.
 */
export async function askAfterExpense(): Promise<boolean> {
  return (await offerCapture()) || offerNotifications();
}

/** `completed` once per user, and only for someone who was offered it, so the funnel stays a ratio. */
export function reportCaptureEnabled(): void {
  const userId = useAuthStore.getState().user?.id;
  if (!userId) return;
  const store = storage();
  if (!store.getBoolean(offeredKey(userId)) || store.getBoolean(enabledKey(userId))) return;
  store.set(enabledKey(userId), true);
  trackAction('notification_capture', 'completed');
}
