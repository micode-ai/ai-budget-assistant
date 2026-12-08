import { useMemo } from 'react';
import type { Expense, MerchantRuleReapplyPreview } from '@budget/shared-types';
import type { TransferPrefill } from '../wallet/transferPrefill';
import { EXPENSE_DETAIL_HINT_ORDER, pickExpenseDetailHint, type ExpenseDetailHintId } from './expenseDetailHint';
import { useLikelyOtherAccountHint } from './useLikelyOtherAccountHint';
import { useMirrorTransferHint, type MirrorTransferSheetProps } from './useMirrorTransferHint';
import { useMoveTheRestHint, type MoveTheRestSave } from './useMoveTheRestHint';
import { useSplitReceiptHint } from './useSplitReceiptHint';
import { useTrackSubscriptionHint } from './useTrackSubscriptionHint';

export interface ExpenseDetailHintView {
  id: ExpenseDetailHintId;
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

export interface ExpenseDetailHintOptions {
  /** H7's action opens the rule re-apply sheet on this preview (the card's `MerchantActionsHost`). */
  openReapplyPreview: (preview: MerchantRuleReapplyPreview) => void;
  /** H8 recorded the transfer and deleted this expense, or H15 moved it away: the host closes the detail. */
  onRemoved?: () => void;
  /** H8 "Edit before saving": the host opens the transfer form. */
  openTransferForm: (prefill: TransferPrefill) => void;
  /** H13: the host loaded an attached receipt image for this expense. */
  hasReceiptImage?: boolean;
  /** H13/H9 push a route: the desktop dialog closes itself first (absent on the phone route). */
  onNavigateAway?: () => void;
}

/**
 * The expense detail screen's one-per-screen arbiter (phone route and desktop `ExpenseDialog`, both
 * through `ExpenseDetailsCard`): H7 > H15 > H8 > H13 > H9. H7 keeps its own behaviour —
 * `afterSave`, `consume` (entering edit mode) and `completed` pass straight through.
 */
export function useExpenseDetailHint(expense: Expense, opts: ExpenseDetailHintOptions): {
  view: ExpenseDetailHintView | null;
  afterSave: (save: MoveTheRestSave) => void;
  consume: () => void;
  moveTheRestCompleted: () => void;
  mirrorSheet: MirrorTransferSheetProps;
} {
  const { openReapplyPreview, onRemoved, openTransferForm, hasReceiptImage, onNavigateAway } = opts;
  const moveTheRest = useMoveTheRestHint(expense.id);
  const mirror = useMirrorTransferHint({
    slot: 'expenseDetail',
    kind: 'expense',
    local: {
      id: expense.id,
      serverId: expense.serverId,
      clientId: expense.clientId,
      amount: expense.amount,
      currencyCode: expense.currencyCode,
    },
    onDone: onRemoved,
    openTransferForm,
  });

  const likelyOtherAccount = useLikelyOtherAccountHint(expense, onRemoved);
  const splitReceipt = useSplitReceiptHint(expense, { hasReceiptImage, onNavigateAway });
  const trackSubscription = useTrackSubscriptionHint({ slot: 'expenseDetail', expense, onNavigateAway });

  const h7 = moveTheRest.view;
  const h7Act = moveTheRest.act;
  const h15 = likelyOtherAccount.view;
  const h8 = mirror.view;
  const h13 = splitReceipt.view;
  const h9 = trackSubscription.view;
  const view = useMemo((): ExpenseDetailHintView | null => {
    const byId: Record<ExpenseDetailHintId, ExpenseDetailHintView | null> = {
      moveTheRest: h7
        ? {
            id: 'moveTheRest',
            text: h7.text,
            actionLabel: h7.actionLabel,
            // Waits for this save's PATCH and the learned rule, then opens the re-apply sheet on
            // one fresh preview — or nothing when there is nothing left to move.
            onAction: () => {
              void h7Act().then((preview) => {
                if (preview) openReapplyPreview(preview);
              });
            },
            onDismiss: h7.onDismiss,
          }
        : null,
      likelyOtherAccount: h15 ? { id: 'likelyOtherAccount', ...h15 } : null,
      mirrorTransfer: h8 ? { id: 'mirrorTransfer', ...h8 } : null,
      splitReceipt: h13 ? { id: 'splitReceipt', ...h13 } : null,
      trackSubscription: h9 ? { id: 'trackSubscription', ...h9 } : null,
    };
    return pickExpenseDetailHint(EXPENSE_DETAIL_HINT_ORDER.map((id) => byId[id]));
  }, [h7, h7Act, h15, h8, h13, h9, openReapplyPreview]);

  return {
    view,
    afterSave: moveTheRest.afterSave,
    consume: moveTheRest.consume,
    moveTheRestCompleted: moveTheRest.completed,
    mirrorSheet: mirror.sheet,
  };
}
