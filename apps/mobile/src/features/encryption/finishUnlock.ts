import { useAccountStore } from '@/stores/accountStore';
import { useEncryptionPromptStore } from '@/stores/encryptionPromptStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { reloadDecrypted } from '@/stores/reloadDecrypted';

/** Time for the writes that waited on the unlock to reach the server before the lists are read again. */
const RELOAD_DELAY_MS = 2000;

/** After an unlock or a recovery: load the account's key, share it, send what waited, read the rows again. */
export async function finishUnlock(): Promise<void> {
  const { currentAccountId: accountId, isOwner } = useAccountStore.getState();
  if (accountId) {
    const store = useEncryptionStore.getState();
    const outcome = await store.fetchAccountKey(accountId);
    // An encrypted account whose keys were all lost to a reset. The server refuses if a member holds one.
    if (outcome === 'none' && isOwner()) await store.renewLostKey(accountId).catch(() => undefined);
    // 400 where the account is not encrypted: nothing to share then.
    void store.grantPendingMembers(accountId).catch(() => undefined);
  }
  const sent = useEncryptionPromptStore.getState().unlocked();
  // Rows pulled while locked hold blanks: read them again now that they can be opened.
  setTimeout(reloadDecrypted, sent ? RELOAD_DELAY_MS : 0);
}
