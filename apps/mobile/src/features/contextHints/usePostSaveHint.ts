import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Category, Expense } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useCategoryStore } from '../../stores/categoryStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { showAlert } from '../../utils/alert';
import { moveErrorMessageKey } from '../expenses/moveTargets';
import { moveToSuggestedAccount } from './otherAccountHint';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useFeatureVisitStore } from '../../stores/featureVisitStore';
import { categoryLabel } from '../../utils/entityLabel';
import { ALL_ACCOUNTS_FEATURE_ID, ALL_ACCOUNTS_ROUTE } from './contextHintConstants';
import { invalidateContextHints } from './contextHintsLoader';
import { isSilenced } from './hintSilence';
import type { HintCandidate } from './hintTypes';
import { findSavedExpense, mergeAtSaveDrawable, openSecondAccountFirstHint } from './postSaveHints';
import { postSaveDismissed, releaseClaimedPostSave, type Landing, type PostSaveHint } from './postSaveQueue';
import { selectHint } from './selectHint';
import { useHintSilence } from './useHintSilence';
import type { SimilarCategoriesMergeSheetProps } from './useSimilarCategoriesHint';

/** What `PostSaveHintSlot` needs to draw a post-save hint card. */
export interface PostSaveHintView {
  text: string;
  actionLabel: string;
  onAction(): void;
  onDismiss(): void;
}

export interface PostSaveHintState {
  /** `null` = draw nothing. */
  view: PostSaveHintView | null;
  /** H5 opens `CategoryMergeSheet` with source and target preselected (hidden while `source` is null). */
  mergeSheet: SimilarCategoriesMergeSheetProps;
  /** H3 is drawn: the home's "For you" must not offer `all-accounts` at the same time. */
  offersAllAccounts: boolean;
}

/** The candidate a queued item stands for: H5 (a merge) and H15 (a move) change data, H3 only opens a screen. */
export function postSaveCandidate(h: PostSaveHint, landing: Landing): HintCandidate {
  return {
    id: h.id,
    slot: landing === 'home' ? 'homeTop' : 'transactionsTop',
    subject: h.subject,
    write: h.id !== 'secondAccountFirst',
  };
}

type Translate = (key: string, opts?: Record<string, unknown>) => string;

/**
 * Text and action label of a claimed item, or `null` when it cannot be drawn (H5's other category
 * is no longer live). Names only the user's own merchant and category — never a count.
 */
export function postSaveText(
  h: PostSaveHint,
  live: readonly Category[],
  t: Translate,
  expenses: readonly Expense[] = [],
): { text: string; actionLabel: string } | null {
  if (h.id === 'secondAccountFirst') {
    return { text: t('contextHints.secondAccountFirst'), actionLabel: t('contextHints.homeTotalAction') };
  }
  if (h.id === 'likelyOtherAccount') {
    // Only while the saved row is still here (not moved, deleted or swapped out with the account).
    const row = findSavedExpense(expenses, h.expenseId);
    if (!row || (row.accountId && row.accountId !== h.accountId)) return null;
    return {
      text: t('contextHints.likelyOtherAccount', { merchant: h.merchant, account: h.targetAccountName }),
      actionLabel: t('contextHints.likelyOtherAccountAction'),
    };
  }
  if (!mergeAtSaveDrawable(h, live)) return null;
  const other = live.find((c) => !c.isDeleted && c.id === h.otherCategoryId);
  if (!other || !h.merchant) return null;
  return {
    text: t('contextHints.mergeAtSave', { merchant: h.merchant, category: categoryLabel(other) }),
    actionLabel: t('contextHints.mergeAction'),
  };
}

/**
 * The post-save hint of one landing screen (home or transactions; only one of the phone/desktop
 * components is mounted).
 *
 * - CLAIM: the queued item is taken out of the queue into component state only while the screen is
 *   focused, for the current account, when nothing silences it, it is not dismissed, AND it can be
 *   drawn (`postSaveText` non-null — for H5 both categories live). Otherwise it stays queued.
 * - DRAWN: once the card is on screen the item is consumed; H3 is written to the dismissal ledger at
 *   that moment (H3 is "once" — a stale cached answer next session must not show it again).
 * - RELEASE: a claimed item that was NEVER drawn is put back in the queue (`releaseClaimedPostSave`)
 *   on blur, on unmount (the phone/desktop swap at 1024 px), or when a silencer appears right after
 *   the claim — unless a newer item was queued since. A drawn item is dropped then. An account
 *   change drops the item without putting it back (the switch clears the queue too).
 */
export function usePostSaveHint(
  landing: Landing,
  screen: { firstWeekVisible?: boolean; anomalyVisible?: boolean },
): PostSaveHintState {
  const { t } = useTranslation();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const categories = useCategoryStore((s) => s.categories);
  const expenses = useExpenseStore((s) => s.expenses);
  const queued = useContextHintStore((s) => s.postSave);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence(screen);

  const [focused, setFocused] = useState(false);
  const [claimed, setClaimed] = useState<PostSaveHint | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  // Mirrors for the blur/unmount cleanups, which run with stale closures.
  const claimedRef = useRef<PostSaveHint | null>(null);
  const drawnRef = useRef(false);

  const copyFor = useCallback(
    (h: PostSaveHint) => postSaveText(h, categories, t, expenses),
    [categories, t, expenses],
  );

  const drop = useCallback(() => {
    claimedRef.current = null;
    drawnRef.current = false;
    setClaimed(null);
    setMergeOpen(false);
  }, []);

  /** Let go of the claimed item, putting it back when it was never drawn (same account only). */
  const release = useCallback(() => {
    const c = claimedRef.current;
    const drawn = drawnRef.current;
    claimedRef.current = null;
    drawnRef.current = false;
    if (!c || c.accountId !== useAccountStore.getState().currentAccountId) return;
    const store = useContextHintStore.getState();
    // A dismissed item (its own key, or H4's for the same pair) is never put back.
    if (postSaveDismissed(c, store.dismissed)) return;
    const back = releaseClaimedPostSave(c, drawn, store.postSave);
    if (back) store.queuePostSave(back);
  }, []);

  // Focus only flips a flag; the claim below also re-runs when an item is queued while the screen
  // is already focused (a desktop dialog saving over the transactions screen).
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        release();
        setClaimed(null);
        setMergeOpen(false);
      };
    }, [release]),
  );

  // Unmount without a blur (ExpensesMobile ↔ ExpensesDesktop when the window crosses 1024 px).
  useEffect(() => () => release(), [release]);

  useEffect(() => {
    if (!focused || !queued || claimed) return;
    // Retired since it was queued (✕ on it, or on H4 for the same pair): drop it, never draw it.
    if (postSaveDismissed(queued, dismissed)) {
      const store = useContextHintStore.getState();
      if (store.postSave === queued) store.clearPostSave();
      return;
    }
    // Silenced, dismissed, or not drawable: not claimed, it stays queued.
    if (!selectHint([postSaveCandidate(queued, landing)], dismissed, silence)) return;
    if (!copyFor(queued)) return;
    const taken = useContextHintStore.getState().takePostSave(accountId, true);
    if (!taken) return;
    claimedRef.current = taken;
    drawnRef.current = false;
    setClaimed(taken);
  }, [focused, queued, claimed, landing, dismissed, silence, accountId, copyFor]);

  // After the claim: another account, a silencer (an anomaly alert arriving right after the save),
  // or a category gone — let go (put back if never drawn).
  useEffect(() => {
    if (!claimed) return;
    if (claimed.accountId !== accountId) {
      drop();
      return;
    }
    // The merge sheet is open: the merge itself removes a category; `onMerged` finishes the item.
    if (mergeOpen) return;
    if (isSilenced(postSaveCandidate(claimed, landing), silence) || !copyFor(claimed)) {
      release();
      drop();
    }
  }, [claimed, accountId, landing, silence, copyFor, release, drop, mergeOpen]);

  const visible =
    claimed &&
    claimed.accountId === accountId &&
    !isSilenced(postSaveCandidate(claimed, landing), silence)
      ? claimed
      : null;
  const copy = visible ? copyFor(visible) : null;
  const drawnItem = visible && copy ? visible : null;

  // The card is on screen: the item is consumed; H3 goes to the ledger now (it is "once").
  useEffect(() => {
    if (!drawnItem || drawnRef.current) return;
    drawnRef.current = true;
    if (drawnItem.id === 'secondAccountFirst') {
      useContextHintStore.getState().dismiss(drawnItem.id, drawnItem.subject);
    }
  }, [drawnItem]);

  const onDismiss = useCallback(() => {
    if (!drawnItem) return;
    useContextHintStore.getState().dismiss(drawnItem.id, drawnItem.subject);
    drop();
  }, [drawnItem, drop]);

  const onAction = useCallback(() => {
    if (!drawnItem) return;
    if (drawnItem.id === 'mergeAtSave') {
      setMergeOpen(true);
      return;
    }
    if (drawnItem.id === 'likelyOtherAccount') {
      const row = findSavedExpense(useExpenseStore.getState().expenses, drawnItem.expenseId);
      drop();
      if (!row) return;
      void moveToSuggestedAccount(
        row.id,
        { accountId: drawnItem.targetAccountId, accountName: drawnItem.targetAccountName },
        {
          move: useExpenseStore.getState().moveExpense,
          alert: showAlert,
          errorKey: moveErrorMessageKey,
          t,
        },
      );
      return;
    }
    openSecondAccountFirstHint(drawnItem.subject, ALL_ACCOUNTS_FEATURE_ID, ALL_ACCOUNTS_ROUTE, {
      dismiss: useContextHintStore.getState().dismiss,
      markVisited: useFeatureVisitStore.getState().markVisited,
      push: (href) => router.push(href as never),
    });
    drop();
  }, [drawnItem, drop, t]);

  const view = useMemo<PostSaveHintView | null>(
    () => (drawnItem && copy ? { text: copy.text, actionLabel: copy.actionLabel, onAction, onDismiss } : null),
    [drawnItem, copy, onAction, onDismiss],
  );

  const merge = claimed && claimed.id === 'mergeAtSave' && claimed.accountId === accountId ? claimed : null;
  const source = useMemo(
    () => (merge && mergeOpen ? categories.find((c) => c.id === merge.pair.sourceId) ?? null : null),
    [merge, mergeOpen, categories],
  );
  const target = useMemo(
    () => (merge && mergeOpen ? categories.find((c) => c.id === merge.pair.targetId) ?? null : null),
    [merge, mergeOpen, categories],
  );
  const onClose = useCallback(() => setMergeOpen(false), []);
  const onMerged = useCallback(() => {
    // A completed merge retires the pair for both hints (H5 and H4), and the pairs are asked again.
    if (merge) {
      const { dismiss } = useContextHintStore.getState();
      dismiss('mergeAtSave', merge.subject);
      dismiss('similarCategories', merge.subject);
      invalidateContextHints();
    }
    drop();
  }, [merge, drop]);
  const mergeSheet = useMemo(() => ({ source, target, onClose, onMerged }), [source, target, onClose, onMerged]);

  const offersAllAccounts = view !== null && drawnItem?.id === 'secondAccountFirst';
  return useMemo(() => ({ view, mergeSheet, offersAllAccounts }), [view, mergeSheet, offersAllAccounts]);
}
