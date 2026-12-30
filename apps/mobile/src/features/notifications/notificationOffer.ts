import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { MMKV } from 'react-native-mmkv';
import i18n from '@/i18n';
import { registerForPushNotifications } from '@/services/notifications';
import { showAlert } from '@/utils/alert';
import { shouldOfferNotifications } from './shouldOfferNotifications';

/** Lets the screen that was just closed settle before the question appears. */
const SETTLE_MS = 900;

// Opened on first use: a store opened while the module loads breaks every test that imports it.
let mmkv: MMKV | null = null;
const storage = () => (mmkv ??= new MMKV({ id: 'notification-offer' }));

/**
 * After an expense is saved, asks whether to turn notifications on, and only a "yes" opens the system
 * dialog (ABA-1114). It used to open 1.5 s after sign-in, before the app had shown what it would send,
 * and Android stops showing it after two refusals.
 *
 * Resolves to whether the question is going to appear, so a caller does not put another one on top.
 * On Android a new alert replaces the one on screen: do not call it while a follow-up may still report an error.
 * Never throws: it must not affect the save that triggered it.
 */
export async function offerNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    const store = storage();
    const timesOffered = store.getNumber('times') ?? 0;
    const lastOfferedAt = store.getNumber('lastAt') ?? null;
    if (!shouldOfferNotifications({ granted: status === 'granted', canAskAgain, timesOffered, lastOfferedAt, now: Date.now() })) {
      return false;
    }
    setTimeout(() => {
      store.set('times', timesOffered + 1);
      store.set('lastAt', Date.now());
      showAlert(i18n.t('notificationOffer.title'), i18n.t('notificationOffer.body'), [
        { text: i18n.t('notificationOffer.later'), style: 'cancel' },
        { text: i18n.t('notificationOffer.allow'), onPress: () => void registerForPushNotifications({ ask: true }) },
      ]);
    }, SETTLE_MS);
    return true;
  } catch (e) {
    console.warn('[Notifications] Could not offer notifications:', e);
    return false;
  }
}
