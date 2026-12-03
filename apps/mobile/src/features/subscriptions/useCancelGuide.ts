import { useCallback, useEffect, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { showAlert } from '@/utils/alert';
import { buildCancelTarget } from './cancelGuides';

/**
 * Opens the cancel/manage page for a subscription and, when the user returns
 * to the app, asks whether they cancelled. `onCancelled` runs only on "Yes".
 */
export function useCancelGuide(name: string, onCancelled: () => Promise<void> | void) {
  const { t } = useTranslation();
  const pending = useRef(false);
  const cb = useRef(onCancelled);
  cb.current = onCancelled;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !pending.current) return;
      pending.current = false;
      showAlert(
        t('subscriptionManager.cancelPromptTitle'),
        t('subscriptionManager.cancelPromptMessage', { name }),
        [
          { text: t('subscriptionManager.cancelNotYet'), style: 'cancel' },
          { text: t('subscriptionManager.cancelYes'), onPress: () => void cb.current() },
        ],
      );
    });
    return () => sub.remove();
  }, [t, name]);

  return useCallback(async () => {
    const target = buildCancelTarget(name);
    try {
      pending.current = true;
      await Linking.openURL(target.url);
    } catch {
      pending.current = false;
      showAlert(t('common.error'), t('subscriptionManager.cancelOpenFailed'));
    }
  }, [name, t]);
}
