import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReportScope } from '../../components/reports/ReportScopePicker';
import { useAccountStore } from '../../stores/accountStore';
import { useAuthStore } from '../../stores/authStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { resolveExcludedAccounts } from '../all-accounts/useAllAccounts';
import { countedAccounts } from './countedAccounts';
import { reportScopeHint } from './deviceHints';
import { selectHint } from './selectHint';
import { useHintSilence } from './useHintSilence';

export interface ReportScopeHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

/**
 * H12 (slot `reportScope`): the report covers "this account" while the user has two or more
 * counted accounts (the all-accounts rule, `countedAccounts`). A read hint. The action only
 * switches the screen-local scope (`setScope('allAccounts')`) and retires the hint for this
 * account — nothing is generated until the user taps Generate.
 */
export function useReportScopeHint(
  scope: ReportScope,
  setScope: (scope: ReportScope) => void,
): ReportScopeHintView | null {
  const { t } = useTranslation();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const accounts = useAccountStore((s) => s.accounts);
  const userId = useAuthStore((s) => s.user?.id);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  const counted = useMemo(
    () => countedAccounts(accounts, resolveExcludedAccounts(userId, accounts)).length,
    [accounts, userId],
  );

  const hint = useMemo(() => {
    const candidate = reportScopeHint({ counted, scope, accountId });
    return candidate ? selectHint([candidate], dismissed, silence) : null;
  }, [counted, scope, accountId, dismissed, silence]);

  const subject = hint?.subject ?? null;
  const onDismiss = useCallback(() => {
    if (subject) useContextHintStore.getState().dismiss('reportScope', subject);
  }, [subject]);
  const onAction = useCallback(() => {
    setScope('allAccounts');
    // Completed: a completed action dismisses the hint too.
    if (subject) useContextHintStore.getState().dismiss('reportScope', subject);
  }, [subject, setScope]);

  const text = t('contextHints.reportScope');
  const actionLabel = t('contextHints.reportScopeAction');
  return useMemo(
    () => (subject ? { text, actionLabel, onAction, onDismiss } : null),
    [subject, text, actionLabel, onAction, onDismiss],
  );
}
