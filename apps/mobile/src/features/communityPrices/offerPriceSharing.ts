import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { usePriceSharingOfferStore } from '@/stores/priceSharingOfferStore';
import { shouldOfferPriceSharing } from './shouldOfferPriceSharing';

/** Lets the alert and the closing scan screen or dialog settle before the offer appears. */
const SETTLE_MS = 700;

/**
 * Offers sharing anonymous prices once the user leaves a saved receipt. Returns whether the offer
 * is due, so the caller asks for nothing else (a store rating) at the same moment.
 */
export function offerPriceSharing(scanAttestation: string | undefined): boolean {
  const user = useAuthStore.getState().user;
  const accountId = useAccountStore.getState().currentAccountId;
  if (!user || !accountId) return false;

  const store = usePriceSharingOfferStore.getState();
  const due = shouldOfferPriceSharing({
    user,
    hasAttestation: !!scanAttestation,
    isEncryptedAccount: useEncryptionStore.getState().getAccountKey(accountId) !== null,
    alreadyAnswered: store.isAnswered(user.id),
  });
  if (due) setTimeout(() => store.offer(user.id), SETTLE_MS);
  return due;
}
