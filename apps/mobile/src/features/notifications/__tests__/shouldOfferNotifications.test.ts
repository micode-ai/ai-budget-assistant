import { OFFER_PAUSE_MS, shouldOfferNotifications } from '../shouldOfferNotifications';

const fresh = { granted: false, canAskAgain: true, timesOffered: 0, lastOfferedAt: null, now: 1_800_000_000_000 };

describe('shouldOfferNotifications', () => {
  it('asks a user who was never asked', () => {
    expect(shouldOfferNotifications(fresh)).toBe(true);
  });

  it('does not ask when a yes changes nothing', () => {
    expect(shouldOfferNotifications({ ...fresh, granted: true })).toBe(false);
    expect(shouldOfferNotifications({ ...fresh, canAskAgain: false })).toBe(false);
  });

  it('asks once more after the pause, then never again', () => {
    const once = { ...fresh, timesOffered: 1 };
    expect(shouldOfferNotifications({ ...once, lastOfferedAt: fresh.now - OFFER_PAUSE_MS + 1 })).toBe(false);
    expect(shouldOfferNotifications({ ...once, lastOfferedAt: fresh.now - OFFER_PAUSE_MS })).toBe(true);
    expect(shouldOfferNotifications({ ...fresh, timesOffered: 2, lastOfferedAt: 0 })).toBe(false);
  });
});
