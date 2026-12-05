import { pickScreenSlot, WALLET_SLOT_ORDER } from '../pickScreenSlot';
import { rateAlertCurrencies, rateAlertHint, reportScopeHint, walletReadyFor } from '../deviceHints';

describe('H10 rate alert', () => {
  it('H10 needs two wallet currencies, a settled wallet and watch load, and no watch', () => {
    const base = { walletCurrencies: ['PLN', 'EUR'], walletReady: true, watchesLoaded: true, watchCount: 0 };
    expect(rateAlertHint(base)?.subject).toBe('EUR,PLN');
    expect(rateAlertHint(base)).toEqual({ id: 'rateAlert', slot: 'walletCurrencies', subject: 'EUR,PLN', write: false });
    expect(rateAlertHint({ ...base, walletCurrencies: ['PLN'] })).toBeNull();
    expect(rateAlertHint({ ...base, watchesLoaded: false })).toBeNull();
    expect(rateAlertHint({ ...base, walletReady: false })).toBeNull();
    expect(rateAlertHint({ ...base, watchCount: 1 })).toBeNull();
  });

  it('the subject does not depend on the wallet order', () => {
    const base = { walletReady: true, watchesLoaded: true, watchCount: 0 };
    expect(rateAlertHint({ ...base, walletCurrencies: ['USD', 'EUR', 'PLN'] })?.subject).toBe('EUR,PLN,USD');
    expect(rateAlertHint({ ...base, walletCurrencies: ['PLN', 'USD', 'EUR'] })?.subject).toBe('EUR,PLN,USD');
  });

  it('names the first two currencies in wallet order', () => {
    expect(rateAlertCurrencies(['PLN', 'EUR', 'USD'])).toEqual(['PLN', 'EUR']);
  });

  it('the wallet is ready only once its read landed for the current account', () => {
    // Native: the SQLite read is the answer.
    expect(walletReadyFor({ web: false, accountId: 'A', localLoadedAccountId: 'A', lastPullAccountId: null, lastPullAt: null })).toBe(true);
    expect(walletReadyFor({ web: false, accountId: 'A', localLoadedAccountId: 'B', lastPullAccountId: 'A', lastPullAt: 1 })).toBe(false);
    // Web: only a successful pull for this account.
    expect(walletReadyFor({ web: true, accountId: 'A', localLoadedAccountId: 'A', lastPullAccountId: null, lastPullAt: null })).toBe(false);
    expect(walletReadyFor({ web: true, accountId: 'A', localLoadedAccountId: null, lastPullAccountId: 'A', lastPullAt: 1 })).toBe(true);
    expect(walletReadyFor({ web: true, accountId: 'A', localLoadedAccountId: null, lastPullAccountId: 'B', lastPullAt: 1 })).toBe(false);
    expect(walletReadyFor({ web: true, accountId: null, localLoadedAccountId: null, lastPullAccountId: null, lastPullAt: 1 })).toBe(false);
  });
});

describe('H12 report scope', () => {
  it('H12 only for this-account scope with two counted accounts', () => {
    expect(reportScopeHint({ counted: 2, scope: 'thisAccount', accountId: 'A' })).toEqual({ id: 'reportScope', slot: 'reportScope', subject: 'A', write: false });
    expect(reportScopeHint({ counted: 2, scope: 'allAccounts', accountId: 'A' })).toBeNull();
    expect(reportScopeHint({ counted: 2, scope: 'group', accountId: 'A' })).toBeNull();
    expect(reportScopeHint({ counted: 1, scope: 'thisAccount', accountId: 'A' })).toBeNull();
    expect(reportScopeHint({ counted: 2, scope: 'thisAccount', accountId: null })).toBeNull();
  });
});

describe('wallet: one hint per screen', () => {
  it('the wallet shows H8 instead of H10 when both qualify', () => {
    expect(WALLET_SLOT_ORDER).toEqual(['walletTop', 'walletCurrencies']);
    expect(pickScreenSlot(WALLET_SLOT_ORDER, { walletTop: true, walletCurrencies: true })).toBe('walletTop');
    expect(pickScreenSlot(WALLET_SLOT_ORDER, { walletTop: false, walletCurrencies: true })).toBe('walletCurrencies');
  });
});
