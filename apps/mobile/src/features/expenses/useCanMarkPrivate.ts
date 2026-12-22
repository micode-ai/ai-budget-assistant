import { useEffect, useState } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { canMarkPrivate } from './privateExpense';

/** Whether the current account offers private expenses at all. */
export function useCanMarkPrivate(): boolean {
  const account = useAccountStore((s) => s.currentAccount());
  const accountId = account?.id;
  const [tier, setTier] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    setTier(null);
    if (!accountId || account?.type === 'personal') return;
    const { getAccountKey, getAccountTier } = useEncryptionStore.getState();
    if (getAccountKey(accountId)) return;
    void getAccountTier(accountId).then((value) => live && setTier(value));
    return () => {
      live = false;
    };
  }, [accountId, account?.type]);
  return canMarkPrivate(account?.type, tier);
}
