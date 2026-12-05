import { useCallback, useEffect, useMemo, useRef } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Expense, RecurringCandidate } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useUserSubscriptionStore } from '../../stores/userSubscriptionStore';
import type { HintSlot } from './hintTypes';
import { liveRecurringCandidates, recurringHintForExpense, subscriptionNewParams } from './recurringHints';
import { selectHint } from './selectHint';
import { useContextHints } from './useContextHints';
import { useHintSilence } from './useHintSilence';

export interface TrackSubscriptionHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

export interface TrackSubscriptionHintOptions {
  slot: HintSlot;
  /** The expense detail: only the candidate charged by this expense. Omitted on the Plan tab (first live candidate). */
  expense?: Pick<Expense, 'merchant' | 'currencyCode'>;
  /** The desktop dialog closes itself before the form is pushed over the screen underneath. */
  onNavigateAway?: () => void;
}

/**
 * H9 for one surface — a write hint (hidden for viewers, archived trips and the demo account).
 * Decided from the server answer stamped for the current account AND the tracked subscriptions
 * loaded for it: a candidate whose merchant gained a subscription retires at once, even while the
 * server's cached answer still carries it. The expense detail loads the tracked list once per mount
 * when a candidate matches and the list is not loaded for this account yet.
 *
 * Action: `/subscriptions/new` prefilled with the merchant, the latest charge and its currency; the
 * user saves. No ledger write — the created subscription retires the hint.
 */
export function useTrackSubscriptionHint({ slot, expense, onNavigateAway }: TrackSubscriptionHintOptions): {
  view: TrackSubscriptionHintView | null;
} {
  const { t } = useTranslation();
  const { data } = useContextHints();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const subscriptions = useUserSubscriptionStore((s) => s.subscriptions);
  const trackedLoaded = useUserSubscriptionStore((s) => s.loadedAccountId !== null && s.loadedAccountId === accountId);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  const merchant = expense?.merchant;
  const currencyCode = expense?.currencyCode;
  const forExpense = expense !== undefined;

  // Before the tracked list is loaded, the server's own exclusion is all we know — used only to
  // decide whether loading the list is worth a request, never to draw.
  const unfiltered = useMemo(() => liveRecurringCandidates(data, accountId, []), [data, accountId]);
  const wantsTrackedList = forExpense
    ? recurringHintForExpense(unfiltered, { merchant, currencyCode }) !== null
    : unfiltered.length > 0;

  const loadAsked = useRef<string | null>(null);
  useEffect(() => {
    if (!forExpense || !wantsTrackedList || trackedLoaded || !accountId) return;
    if (loadAsked.current === accountId) return;
    loadAsked.current = accountId;
    void useUserSubscriptionStore.getState().loadSubscriptions();
  }, [forExpense, wantsTrackedList, trackedLoaded, accountId]);

  const candidate = useMemo((): RecurringCandidate | null => {
    if (!trackedLoaded) return null;
    const live = liveRecurringCandidates(data, accountId, subscriptions);
    const shown = forExpense
      ? (() => {
          const c = recurringHintForExpense(live, { merchant, currencyCode });
          return c ? [c] : [];
        })()
      : live;
    const hint = selectHint(
      shown.map((c) => ({ id: 'trackSubscription' as const, slot, subject: c.merchantKey, write: true })),
      dismissed,
      silence,
    );
    return hint ? shown.find((c) => c.merchantKey === hint.subject) ?? null : null;
  }, [trackedLoaded, data, accountId, subscriptions, forExpense, merchant, currencyCode, slot, dismissed, silence]);

  const onAction = useCallback(() => {
    if (!candidate) return;
    onNavigateAway?.();
    router.push({ pathname: '/subscriptions/new', params: subscriptionNewParams(candidate) });
  }, [candidate, onNavigateAway]);
  const onDismiss = useCallback(() => {
    if (candidate) useContextHintStore.getState().dismiss('trackSubscription', candidate.merchantKey);
  }, [candidate]);

  const text = candidate ? t('contextHints.trackSubscription', { merchant: candidate.merchant }) : '';
  const actionLabel = t('contextHints.trackSubscriptionAction');
  const view = useMemo(
    () => (candidate ? { text, actionLabel, onAction, onDismiss } : null),
    [candidate, text, actionLabel, onAction, onDismiss],
  );
  return { view };
}
