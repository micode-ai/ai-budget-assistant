import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import type { ContextHintsResponse } from '@budget/shared-types';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { useHydrationStore } from '../../stores/hydrateTransactions';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useFinancialMonth } from '../../hooks/useFinancialMonth';
import { toDateInputValue } from '../../utils/dateInput';
import { isDemoAccountId } from '../demo/demoAccount';
import { resolveExcludedAccounts } from '../all-accounts/useAllAccounts';
import { firstWeekProbesSettled } from '../firstWeek/firstWeekReadiness';
import {
  contextHintsSettled,
  loadContextHints,
  selectContextHints,
  useContextHintsSession,
  type ContextHintsFetcher,
} from './contextHintsLoader';

export { invalidateContextHints, resetContextHintsSession } from './contextHintsLoader';

const IS_WEB = Platform.OS === 'web';

const fetchHints: ContextHintsFetcher = (accountId, params) => api.getContextHints(accountId, params);

/**
 * Server hints for the CURRENT account (`GET /insights/hints`): `null` until answered for this
 * account, and on any failure, on the demo account, or while signed out.
 *
 * - Range: the account's current financial month, the same window as the home income/expense card
 *   (`useFinancialMonth`), sent as local `YYYY-MM-DD` days.
 * - `exclude`: the all-accounts device exclusion list (`resolveExcludedAccounts`), so
 *   `otherAccountsActive` counts the same accounts the all-accounts screen sums.
 * - Fires only after the transactions of the current account have settled — the same evidence the
 *   first-week card waits for (`firstWeekProbesSettled`: hydrated, plus the server pulls on web) —
 *   so it never joins the dashboard's initial burst (web proxy rate limit).
 * - Once per account, range and exclude list per session (`contextHintsLoader`); a new range asks
 *   again, and `invalidateContextHints()` asks again.
 *
 * Safe to call from several screens: they share one session cache and one claim per account.
 */
export function useContextHints(): {
  data: ContextHintsResponse | null;
  /**
   * The load for the current account is over — answered or failed — or will never run (demo,
   * signed out, no account). Additive: lets a caller wait for the answer without ever blocking on it.
   */
  settled: boolean;
} {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const demo = isDemoAccountId(accountId);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const { current } = useFinancialMonth();
  const from = toDateInputValue(current.start);
  const to = toDateInputValue(current.end);

  const transactionsHydratedFor = useHydrationStore((s) => s.hydratedAccountId);
  const expensePullFor = useExpenseStore((s) => (s.lastPullAt !== null ? s.lastPullAccountId : null));
  const incomePullFor = useIncomeStore((s) => (s.lastPullAt !== null ? s.lastPullAccountId : null));
  const settled = firstWeekProbesSettled({
    accountId,
    isWeb: IS_WEB,
    transactionsHydratedFor,
    expensePullFor,
    incomePullFor,
    walletPullFor: null,
    walletLocalFor: null,
    budgetsLoadedFor: null,
    goalsLoadedFor: null,
  });
  const ready = !!settled.expenses && !!settled.incomes;

  const generation = useContextHintsSession((s) => s.generation);
  const answer = useContextHintsSession((s) => selectContextHints(s.byAccount, accountId));
  const loadSettled = useContextHintsSession((s) => contextHintsSettled(s, accountId));

  useEffect(() => {
    if (!ready || !accountId || demo || !userId) return;
    const exclude = resolveExcludedAccounts(userId, useAccountStore.getState().accounts);
    void loadContextHints(accountId, { from, to, exclude }, fetchHints);
  }, [ready, accountId, demo, userId, from, to, generation]);

  const data = demo || !userId ? null : answer;
  const settledAll = demo || !userId || !accountId || loadSettled;
  return useMemo(() => ({ data, settled: settledAll }), [data, settledAll]);
}
