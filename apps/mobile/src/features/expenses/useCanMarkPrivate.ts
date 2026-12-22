import { useEffect, useState } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { privateOffer, type PrivateOffer } from './privateExpense';

/** Whether the current account offers private expenses, or that is not known yet. */
export function usePrivateOffer(): PrivateOffer {
  const account = useAccountStore((s) => s.currentAccount());
  const accountId = account?.id;
  const hasKey = useEncryptionStore((s) => !!accountId && !!s.getAccountKey(accountId));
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
  return privateOffer(account?.type, tier, hasKey);
}

export const useCanMarkPrivate = (): boolean => usePrivateOffer() === 'yes';
