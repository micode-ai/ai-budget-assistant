import type { ContextHintsResponse } from '@budget/shared-types';
import { homeTotalHint, homeTotalHintDecided, openHomeTotalHint } from '../homeTotalHint';

const answered = (o: Partial<ContextHintsResponse> = {}): ContextHintsResponse => ({
  accountId: 'acc-a',
  similarCategories: [],
  otherAccountsActive: true,
  recurringCandidates: [],
  unusedCategories: [],
  mirrorPairs: [],
  currentAccountHasTransactions: false,
  otherAccountsHaveTransactions: false,
  otherAccountMerchants: [],
  ...o,
});

describe('homeTotalHint', () => {
  it('homeTotalHint is null until the response for this account arrived', () => {
    expect(homeTotalHint(null, 3, 'acc-a')).toBeNull();
    // A response for the previous account never decides for the current one.
    expect(homeTotalHint(answered({ accountId: 'acc-b' }), 3, 'acc-a')).toBeNull();
    expect(homeTotalHint(answered(), 3, null)).toBeNull();
    expect(homeTotalHint(answered(), 3, 'acc-a')).not.toBeNull();
  });

  it('null with one counted account', () => {
    expect(homeTotalHint(answered(), 1, 'acc-a')).toBeNull();
    expect(homeTotalHint(answered(), 0, 'acc-a')).toBeNull();
  });

  it('null when no other account is active', () => {
    expect(homeTotalHint(answered({ otherAccountsActive: false }), 4, 'acc-a')).toBeNull();
  });

  it('subject is the account id', () => {
    expect(homeTotalHint(answered(), 2, 'acc-a')).toEqual({
      id: 'homeTotalOneAccount',
      slot: 'homeTotal',
      subject: 'acc-a',
      write: false,
    });
  });
});

describe('homeTotalHintDecided', () => {
  it('is decided at once with fewer than two counted accounts (H2 can never show)', () => {
    expect(homeTotalHintDecided(1, false)).toBe(true);
    expect(homeTotalHintDecided(0, false)).toBe(true);
  });

  it('with two or more counted accounts waits for the hints load to be over', () => {
    expect(homeTotalHintDecided(2, false)).toBe(false);
    expect(homeTotalHintDecided(2, true)).toBe(true);
  });
});

describe('openHomeTotalHint', () => {
  it('opening the screen completes H2: dismisses the account subject, marks visited, then navigates', () => {
    const calls: string[] = [];
    openHomeTotalHint('acc-a', 'all-accounts', '/all-accounts', {
      dismiss: (id, subject) => calls.push(`dismiss ${id}:${subject}`),
      markVisited: (ids) => calls.push(`visited ${ids.join(',')}`),
      push: (href) => calls.push(`push ${href}`),
    });
    expect(calls).toEqual(['dismiss homeTotalOneAccount:acc-a', 'visited all-accounts', 'push /all-accounts']);
  });
});
