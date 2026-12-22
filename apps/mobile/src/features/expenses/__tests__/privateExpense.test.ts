import { canMarkPrivate, isHiddenExpense, keepsPrivateChoice, privateOffer } from '../privateExpense';

describe('private expense rules', () => {
  it('is offered only in unencrypted shared accounts whose tier is known', () => {
    expect(canMarkPrivate('shared', 0)).toBe(true);
    expect(canMarkPrivate('business', 0)).toBe(true);
    expect(canMarkPrivate('personal', 0)).toBe(false);
    expect(canMarkPrivate('trip', 0)).toBe(false);
    expect(canMarkPrivate('shared', 2)).toBe(false);
    expect(canMarkPrivate('shared', null)).toBe(false);
  });

  it('keeps a resumed private draft private while the tier is loading', () => {
    expect(privateOffer('shared', null, false)).toBe('loading');
    expect(privateOffer(undefined, null, false)).toBe('loading');
    expect(privateOffer('shared', 0, false)).toBe('yes');
    expect(privateOffer('shared', null, true)).toBe('no');
    expect(privateOffer('shared', 2, false)).toBe('no');
    expect(privateOffer('personal', null, false)).toBe('no');
    expect(keepsPrivateChoice('loading', true)).toBe(true);
    expect(keepsPrivateChoice('loading', false)).toBe(false);
    expect(keepsPrivateChoice('no', true)).toBe(false);
  });

  it('hides a private row from everybody but its author', () => {
    expect(isHiddenExpense({ isPrivate: true, userId: 'a' }, 'b')).toBe(true);
    expect(isHiddenExpense({ isPrivate: true, userId: 'a' }, 'a')).toBe(false);
    expect(isHiddenExpense({ isPrivate: false, userId: 'a' }, 'b')).toBe(false);
  });
});
