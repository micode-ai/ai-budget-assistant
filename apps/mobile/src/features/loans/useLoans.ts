import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAccountStore } from '@/stores/accountStore';
import { useLoanStore } from '@/stores/loanStore';

/** Loans of the current account, reloaded on focus. `loaded` is false until THIS account's list is in. */
export function useLoans() {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const { loans, loadedAccountId, errorAccountId, loadLoans } = useLoanStore();

  const load = useCallback(() => {
    // `accountId` is a dependency so that switching accounts reloads the focused screen.
    if (accountId) loadLoans();
  }, [accountId, loadLoans]);
  useFocusEffect(load);

  const loaded = loadedAccountId === accountId;
  return { loans: loaded ? loans : [], loaded, failed: errorAccountId === accountId, reload: load };
}
