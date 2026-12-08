import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { showAlert } from '../../utils/alert';
import { moveErrorMessageKey } from '../expenses/moveTargets';
import { canMoveExpenseRow } from '../groups/groupBudgetMirror';
import { moveToSuggestedAccount, otherAccountFor, otherAccountSubject } from './otherAccountHint';
import { selectHint } from './selectHint';
import { useContextHints } from './useContextHints';
import { useHintSilence } from './useHintSilence';

export interface LikelyOtherAccountHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

/**
 * H15 on the expense detail (ABA-948) — a write hint: "{merchant} usually goes to {account}. Move
 * it there?". Decided from the server answer stamped for the current account; catches the rows no
 * save form saw (bank-push captures, imports, bots). A row the move path refuses (a shared-group
 * share, `canMoveExpenseRow`) never shows it.
 *
 * Action: the normal move; `onRemoved` closes the detail once the row has left this account.
 * ✕ = "it's right here" for this merchant on this account, forever.
 */
export function useLikelyOtherAccountHint(
  expense: Expense,
  onRemoved?: () => void,
): { view: LikelyOtherAccountHintView | null } {
  const { t } = useTranslation();
  const { data } = useContextHints();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const accounts = useAccountStore((s) => s.accounts);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();
  const [busy, setBusy] = useState(false);

  const target = useMemo(() => {
    if (busy || expense.isDeleted || !canMoveExpenseRow(expense)) return null;
    if (expense.accountId && expense.accountId !== accountId) return null;
    const hit = otherAccountFor(data, accountId, expense.merchant, accounts);
    if (!hit || !accountId) return null;
    const subject = otherAccountSubject(accountId, hit.merchantKey);
    const shown = selectHint(
      [{ id: 'likelyOtherAccount', slot: 'expenseDetail', subject, write: true }],
      dismissed,
      silence,
    );
    return shown ? { ...hit, subject } : null;
  }, [busy, expense, accountId, data, accounts, dismissed, silence]);

  const onAction = useCallback(() => {
    if (!target) return;
    setBusy(true);
    void moveToSuggestedAccount(expense.id, target, {
      move: useExpenseStore.getState().moveExpense,
      alert: showAlert,
      errorKey: moveErrorMessageKey,
      t,
    }).then((moved) => {
      setBusy(false);
      if (moved) onRemoved?.();
    });
  }, [target, expense.id, t, onRemoved]);

  const onDismiss = useCallback(() => {
    if (target) useContextHintStore.getState().dismiss('likelyOtherAccount', target.subject);
  }, [target]);

  const text = target
    ? t('contextHints.likelyOtherAccount', { merchant: target.merchant, account: target.accountName })
    : '';
  const actionLabel = t('contextHints.likelyOtherAccountAction');
  const view = useMemo(
    () => (target ? { text, actionLabel, onAction, onDismiss } : null),
    [target, text, actionLabel, onAction, onDismiss],
  );
  return { view };
}
