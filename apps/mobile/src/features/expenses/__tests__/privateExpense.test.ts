import { canMarkPrivate, isHiddenExpense } from '../privateExpense';

describe('private expense rules', () => {
  it('is offered only in unencrypted shared accounts whose tier is known', () => {
    expect(canMarkPrivate('shared', 0)).toBe(true);
    expect(canMarkPrivate('business', 0)).toBe(true);
    expect(canMarkPrivate('personal', 0)).toBe(false);
    expect(canMarkPrivate('trip', 0)).toBe(false);
    expect(canMarkPrivate('shared', 2)).toBe(false);
    expect(canMarkPrivate('shared', null)).toBe(false);
  });

  it('hides a private row from everybody but its author', () => {
    expect(isHiddenExpense({ isPrivate: true, userId: 'a' }, 'b')).toBe(true);
    expect(isHiddenExpense({ isPrivate: true, userId: 'a' }, 'a')).toBe(false);
    expect(isHiddenExpense({ isPrivate: false, userId: 'a' }, 'b')).toBe(false);
  });
});
