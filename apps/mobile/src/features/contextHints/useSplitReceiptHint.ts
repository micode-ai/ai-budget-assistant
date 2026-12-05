import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { api } from '../../services/api';
import { getAccountEncryptionTier } from '../../services/encryptionHelper';
import { useAccountStore } from '../../stores/accountStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { hintKey } from './hintTypes';
import { isSilenced } from './hintSilence';
import { selectHint } from './selectHint';
import {
  receiptSplitEligible,
  splitReceiptHint,
  splitStateFromGetSplit,
  type ReceiptSplitState,
} from './splitReceiptHint';
import { useHintSilence } from './useHintSilence';

export interface SplitReceiptHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

export interface SplitReceiptHintOptions {
  /** The host loaded an attached receipt image (`ReceiptSection.onReceiptLoaded`). */
  hasReceiptImage?: boolean;
  /** The desktop dialog closes itself before the split screen is pushed. */
  onNavigateAway?: () => void;
}

/**
 * H13 on the expense detail — a write hint. Line items are the ones the detail's own
 * `ExpenseItemsSection` loaded into `expenseStore.expenseItems` (never loaded here); the tier is the
 * cached `getAccountEncryptionTier`. The split state is read once per mount through `api.getSplit`
 * directly — never `receiptSplitStore`, whose single slot the split screen owns — and only after
 * every other condition holds (not dismissed, not silenced). It is a read unrelated to any pending
 * write of the user's.
 *
 * Action: `/expense/split` for this expense; the user splits. Hidden for the rest of this mount
 * after the tap; the next mount's check finds the split and the hint retires.
 */
export function useSplitReceiptHint(
  expense: Expense,
  { hasReceiptImage, onNavigateAway }: SplitReceiptHintOptions = {},
): { view: SplitReceiptHintView | null } {
  const { t } = useTranslation();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const accountType = useAccountStore((s) => s.accounts.find((a) => a.id === s.currentAccountId)?.type);
  const rawItems = useExpenseStore((s) => s.expenseItems[expense.id]);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  const liveItemCount = rawItems ? rawItems.filter((i) => !i.isDeleted).length : null;
  const ownRow = !!accountId && expense.accountId === accountId;
  const expenseId = expense.id;

  const [tier, setTier] = useState<{ accountId: string; tier: number } | null>(null);
  const [split, setSplit] = useState<{ key: string; state: ReceiptSplitState } | null>(null);
  const [acted, setActed] = useState<string | null>(null);
  const tierAsked = useRef<string | null>(null);
  const splitAsked = useRef<string | null>(null);

  const encryptionTier = tier && tier.accountId === accountId ? tier.tier : null;
  const splitKey = accountId ? `${accountId}|${expenseId}` : null;
  const splitState: ReceiptSplitState = split && split.key === splitKey ? split.state : 'unknown';

  const base = { expense, accountType, liveItemCount, hasReceiptImage };
  // Would the hint draw if the account were plain and the receipt unsplit? Gates both reads.
  const cheapOk = ownRow && receiptSplitEligible({ ...base, encryptionTier: 0 });
  const askable =
    cheapOk &&
    !dismissed.has(hintKey('splitReceipt', expenseId)) &&
    !isSilenced({ id: 'splitReceipt', slot: 'expenseDetail', subject: expenseId, write: true }, silence);

  useEffect(() => {
    if (!askable || !accountId || tierAsked.current === accountId) return;
    tierAsked.current = accountId;
    let live = true;
    let done = false;
    void getAccountEncryptionTier(accountId)
      .then((value) => {
        if (live) setTier({ accountId, tier: value });
      })
      .catch((e) => console.warn('[splitReceiptHint] encryption tier unknown', e))
      .finally(() => {
        done = true;
      });
    return () => {
      live = false;
      // Abandoned before it answered: a later render may ask again.
      if (!done && tierAsked.current === accountId) tierAsked.current = null;
    };
  }, [askable, accountId]);

  const readyToAsk = askable && encryptionTier === 0;
  useEffect(() => {
    if (!readyToAsk || !splitKey || splitAsked.current === splitKey) return;
    splitAsked.current = splitKey;
    const key = splitKey;
    const askedFor = accountId;
    let live = true;
    let done = false;
    void splitStateFromGetSplit(() => api.getSplit(expenseId)).then((state) => {
      done = true;
      // Answered for the account it was asked in only.
      if (live && useAccountStore.getState().currentAccountId === askedFor) setSplit({ key, state });
    });
    return () => {
      live = false;
      if (!done && splitAsked.current === key) splitAsked.current = null;
    };
  }, [readyToAsk, splitKey, expenseId, accountId]);

  const show = useMemo(() => {
    if (!ownRow || acted === splitKey) return false;
    const c = splitReceiptHint({ expense, accountType, liveItemCount, hasReceiptImage, encryptionTier, splitState });
    return c ? selectHint([c], dismissed, silence) !== null : false;
  }, [ownRow, acted, splitKey, expense, accountType, liveItemCount, hasReceiptImage, encryptionTier, splitState, dismissed, silence]);

  const onAction = useCallback(() => {
    setActed(splitKey);
    onNavigateAway?.();
    router.push({ pathname: '/expense/split', params: { expenseId } });
  }, [splitKey, onNavigateAway, expenseId]);
  const onDismiss = useCallback(() => {
    useContextHintStore.getState().dismiss('splitReceipt', expenseId);
  }, [expenseId]);

  const text = t('contextHints.splitReceipt');
  const actionLabel = t('contextHints.splitReceiptAction');
  const view = useMemo(
    () => (show ? { text, actionLabel, onAction, onDismiss } : null),
    [show, text, actionLabel, onAction, onDismiss],
  );
  return { view };
}
