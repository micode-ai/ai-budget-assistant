import { useCallback, useMemo } from 'react';
import { router } from 'expo-router';
import { useAccountStore } from '../../stores/accountStore';
import { useAuthStore } from '../../stores/authStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useFeatureVisitStore } from '../../stores/featureVisitStore';
import { resolveExcludedAccounts } from '../all-accounts/useAllAccounts';
import { ALL_ACCOUNTS_FEATURE_ID, ALL_ACCOUNTS_ROUTE } from './contextHintConstants';
import { countedAccounts } from './countedAccounts';
import { homeTotalHint, homeTotalHintDecided, openHomeTotalHint } from './homeTotalHint';
import { selectHint } from './selectHint';
import { useContextHints } from './useContextHints';
import { useHintSilence } from './useHintSilence';

/** What `IncomeExpensesCard` needs to draw H2. */
export interface HomeTotalHintView {
  onAction: () => void;
  onDismiss: () => void;
}

export interface HomeTotalHintState {
  /** `null` = draw nothing. */
  view: HomeTotalHintView | null;
  /**
   * H2's visibility is known (see `homeTotalHintDecided`). The dashboards hold "For you" until it is,
   * so "For you" never persists `all-accounts` only to be swapped out when H2 appears.
   */
  decided: boolean;
}

/**
 * H2, decided ONCE per dashboard (`DashboardMobile` / `DashboardDesktop`, only one is mounted) and
 * handed to the card through `HomeWidgetContext`, so the dashboard also knows to keep "For you" off
 * the same feature while it shows.
 */
export function useHomeTotalHint(screen: {
  firstWeekVisible?: boolean;
  anomalyVisible?: boolean;
  /**
   * Another slot of the home ranks above H2 and draws its hint (`pickScreenSlot`, one hint per
   * screen): draw nothing. `decided` is unaffected.
   */
  suppressed?: boolean;
}): HomeTotalHintState {
  const { data, settled } = useContextHints();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const accounts = useAccountStore((s) => s.accounts);
  const userId = useAuthStore((s) => s.user?.id);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence(screen);

  const counted = useMemo(
    () => countedAccounts(accounts, resolveExcludedAccounts(userId, accounts)).length,
    [accounts, userId],
  );

  const hint = useMemo(() => {
    const candidate = homeTotalHint(data, counted, accountId);
    return candidate ? selectHint([candidate], dismissed, silence) : null;
  }, [data, counted, accountId, dismissed, silence]);

  const suppressed = screen.suppressed ?? false;
  const subject = suppressed ? null : hint?.subject ?? null;
  const onDismiss = useCallback(() => {
    if (subject) useContextHintStore.getState().dismiss('homeTotalOneAccount', subject);
  }, [subject]);
  const onAction = useCallback(() => {
    if (!subject) return;
    openHomeTotalHint(subject, ALL_ACCOUNTS_FEATURE_ID, ALL_ACCOUNTS_ROUTE, {
      dismiss: useContextHintStore.getState().dismiss,
      markVisited: useFeatureVisitStore.getState().markVisited,
      push: (href) => router.push(href as never),
    });
  }, [subject]);

  const decided = homeTotalHintDecided(counted, settled);
  return useMemo(
    () => ({ view: subject ? { onAction, onDismiss } : null, decided }),
    [subject, onAction, onDismiss, decided],
  );
}
