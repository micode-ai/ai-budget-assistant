import { shouldOfferPriceSharing } from '../shouldOfferPriceSharing';

const due = {
  user: { contributeCommunityPrices: false, leafletConsentNoticeAt: null },
  hasAttestation: true,
  isEncryptedAccount: false,
  alreadyAnswered: false,
};

describe('shouldOfferPriceSharing', () => {
  it('offers after a scan the server signed, to a user who does not share yet', () => {
    expect(shouldOfferPriceSharing(due)).toBe(true);
  });

  it('stays silent when the receipt could not contribute anyway', () => {
    expect(shouldOfferPriceSharing({ ...due, hasAttestation: false })).toBe(false);
    expect(shouldOfferPriceSharing({ ...due, isEncryptedAccount: true })).toBe(false);
  });

  it('never repeats itself and never asks someone who already shares', () => {
    expect(shouldOfferPriceSharing({ ...due, alreadyAnswered: true })).toBe(false);
    expect(shouldOfferPriceSharing({ ...due, user: { contributeCommunityPrices: true } })).toBe(false);
  });

  it('does not nag someone who shared once and turned it off', () => {
    const user = { contributeCommunityPrices: false, leafletConsentNoticeAt: '2026-11-11T10:00:00.000Z' };
    expect(shouldOfferPriceSharing({ ...due, user })).toBe(false);
  });

  it('waits for the profile: an unset flag is unknown, not off', () => {
    expect(shouldOfferPriceSharing({ ...due, user: {} })).toBe(false);
    expect(shouldOfferPriceSharing({ ...due, user: null })).toBe(false);
  });
});
