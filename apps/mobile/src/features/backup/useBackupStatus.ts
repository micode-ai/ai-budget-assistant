import { useEffect } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { useBackupStatusStore } from '@/stores/backupStatusStore';

/** The current account's backup status, loaded on mount and on an account switch. */
export function useBackupStatus() {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const status = useBackupStatusStore((s) => (accountId ? s.byAccount[accountId] ?? null : null));
  useEffect(() => {
    if (accountId) void useBackupStatusStore.getState().load(accountId);
  }, [accountId]);
  return { accountId, status };
}
