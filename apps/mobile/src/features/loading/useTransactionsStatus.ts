import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useAccountStore } from '@/stores/accountStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { hydrateTransactions, useHydrationStore } from '@/stores/hydrateTransactions';
import { pullStampForAccount } from '@/features/dashboard/dataReadiness';
import { transactionsStatus, type LoadStatus } from './loadStatus';

/** For a screen that states something about the transactions: loads them if nobody has, and says how that went. */
export function useTransactionsStatus(): { status: LoadStatus; retry: () => void } {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const expensesPulled = useExpenseStore(
    (s) => pullStampForAccount(s.lastPullAt, s.lastPullAccountId, accountId) !== null,
  );
  const incomesPulled = useIncomeStore(
    (s) => pullStampForAccount(s.lastPullAt, s.lastPullAccountId, accountId) !== null,
  );
  const hydrated = useHydrationStore((s) => accountId !== null && s.hydratedAccountId === accountId);
  const hydrating = useHydrationStore((s) => s.isHydrating);
  const [attemptedFor, setAttemptedFor] = useState<string | null>(null);

  const load = useCallback(
    (force: boolean) => {
      if (!accountId) return;
      hydrateTransactions({ force })
        .catch((e) => console.warn('[transactions] not loaded:', e instanceof Error ? e.message : String(e)))
        .finally(() => setAttemptedFor(accountId));
    },
    [accountId],
  );

  const answered = Platform.OS === 'web' ? expensesPulled && incomesPulled : hydrated;
  useEffect(() => {
    // Joins the load already in flight, if there is one.
    if (!answered) load(false);
  }, [answered, load]);

  return {
    status: transactionsStatus({
      isWeb: Platform.OS === 'web',
      pulled: expensesPulled && incomesPulled,
      hydrated,
      hydrating,
      attempted: attemptedFor !== null && attemptedFor === accountId,
    }),
    retry: useCallback(() => load(true), [load]),
  };
}
