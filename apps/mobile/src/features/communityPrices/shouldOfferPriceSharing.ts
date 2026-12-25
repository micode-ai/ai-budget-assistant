import type { User } from '@budget/shared-types';

export interface PriceSharingOfferInput {
  user: Pick<User, 'contributeCommunityPrices' | 'leafletConsentNoticeAt'> | null | undefined;
  /** The server signed this scan, i.e. the receipt is one that could contribute prices. */
  hasAttestation: boolean;
  /** An end-to-end encrypted account never contributes, so asking there would promise nothing. */
  isEncryptedAccount: boolean;
  /** This user has already answered (or closed) the offer on this device. */
  alreadyAnswered: boolean;
}

/** Whether to offer sharing anonymous prices after a saved receipt. Pure. */
export function shouldOfferPriceSharing({
  user,
  hasAttestation,
  isEncryptedAccount,
  alreadyAnswered,
}: PriceSharingOfferInput): boolean {
  if (!hasAttestation || isEncryptedAccount || alreadyAnswered) return false;
  // Strictly `false`: an unset flag means the profile is not loaded yet, not that sharing is off.
  if (user?.contributeCommunityPrices !== false) return false;
  // Stamped on opt-in, so sharing that is off with a stamp was turned off on purpose.
  return !user.leafletConsentNoticeAt;
}
