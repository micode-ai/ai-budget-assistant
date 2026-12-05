import { useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAccountStore } from '../../stores/accountStore';
import { useAuthStore } from '../../stores/authStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExchangeRateWatchStore } from '../../stores/exchangeRateWatchStore';
import { useWalletStore } from '../../stores/walletStore';
import { rateAlertCurrencies, rateAlertHint, walletReadyFor } from './deviceHints';
import { selectHint } from './selectHint';
import { useHintSilence } from './useHintSilence';

export interface WalletHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

/**
 * H10 (slot `walletCurrencies`): the wallet holds two or more currencies and the user has no rate
 * watch — offer the existing rate-alerts screen. A read hint (a rate target is personal; viewers
 * see it too). Decided only once the wallet answered for the current account AND the watches were
 * loaded for this user. The screen loads the watches (`loadWatches`) — this hook only reads.
 *
 * `visible` is whether it WOULD draw, reported to `pickScreenSlot`; `view` is null when another
 * slot of the wallet ranks above it (`suppressed`).
 */
export function useWalletHint(screen: { suppressed?: boolean } = {}): {
  visible: boolean;
  view: WalletHintView | null;
} {
  const { t } = useTranslation();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const walletSummary = useWalletStore((s) => s.walletSummary);
  const localLoadedAccountId = useWalletStore((s) => s.localLoadedAccountId);
  const lastPullAccountId = useWalletStore((s) => s.lastPullAccountId);
  const lastPullAt = useWalletStore((s) => s.lastPullAt);
  const watchCount = useExchangeRateWatchStore((s) => s.watches.length);
  const loadedForUserId = useExchangeRateWatchStore((s) => s.loadedForUserId);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  const currencies = useMemo(() => walletSummary.map((s) => s.currencyCode), [walletSummary]);

  const hint = useMemo(() => {
    const walletReady = walletReadyFor({
      web: Platform.OS === 'web',
      accountId,
      localLoadedAccountId,
      lastPullAccountId,
      lastPullAt,
    });
    const candidate = rateAlertHint({
      walletCurrencies: currencies,
      walletReady,
      watchesLoaded: userId !== null && loadedForUserId === userId,
      watchCount,
    });
    return candidate ? selectHint([candidate], dismissed, silence) : null;
  }, [accountId, localLoadedAccountId, lastPullAccountId, lastPullAt, currencies, userId, loadedForUserId, watchCount, dismissed, silence]);

  const subject = hint?.subject ?? null;
  const onDismiss = useCallback(() => {
    if (subject) useContextHintStore.getState().dismiss('rateAlert', subject);
  }, [subject]);
  // Not dismissed on tap: it retires by itself once a watch exists, and backing out of the
  // rate-alerts screen without setting one leaves the suggestion standing.
  const onAction = useCallback(() => {
    router.push('/wallet/rate-alerts');
  }, []);

  const [first, second] = rateAlertCurrencies(currencies);
  const text = subject ? t('contextHints.rateAlert', { first, second }) : '';
  const actionLabel = t('contextHints.rateAlertAction');
  const suppressed = screen.suppressed ?? false;
  const view = useMemo(
    () => (subject && !suppressed ? { text, actionLabel, onAction, onDismiss } : null),
    [subject, suppressed, text, actionLabel, onAction, onDismiss],
  );
  return { visible: subject !== null, view };
}
