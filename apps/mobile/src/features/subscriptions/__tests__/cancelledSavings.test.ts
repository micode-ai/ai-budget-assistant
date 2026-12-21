import type { UserSubscription } from '@budget/shared-types';
import { computeCancelledSavings, fullMonthsBetween } from '../cancelledSavings';

const sub = (o: Partial<UserSubscription>): UserSubscription =>
  ({ id: 'a', currencyCode: 'PLN', isActive: false, monthlyEquivalent: 20, cancelledAt: null, ...o }) as UserSubscription;

const now = new Date('2026-12-21T10:00:00Z');

describe('fullMonthsBetween', () => {
  it('counts only completed months', () => {
    expect(fullMonthsBetween('2026-09-21', now)).toBe(3);
    expect(fullMonthsBetween('2026-09-22', now)).toBe(2);
    expect(fullMonthsBetween('2026-12-21', now)).toBe(0);
    expect(fullMonthsBetween('2027-01-01', now)).toBe(0);
  });
});

describe('computeCancelledSavings', () => {
  it('returns null when nothing is cancelled', () => {
    expect(computeCancelledSavings([sub({ isActive: true })], 'PLN', now)).toBeNull();
  });
  it('sums monthly and estimates cumulative from the end date', () => {
    const r = computeCancelledSavings(
      [sub({ id: '1', cancelledAt: '2026-09-21' }), sub({ id: '2', monthlyEquivalent: 10, cancelledAt: '2026-11-01' })],
      'PLN',
      now,
    )!;
    expect(r.monthly).toBe(30);
    expect(r.cumulative).toBe(20 * 3 + 10 * 1);
    expect(r.count).toBe(2);
  });
  it('counts undated rows monthly but not cumulative', () => {
    const r = computeCancelledSavings([sub({})], 'PLN', now)!;
    expect(r.monthly).toBe(20);
    expect(r.cumulative).toBe(0);
  });
  it('never mixes currencies', () => {
    const r = computeCancelledSavings([sub({ id: '1' }), sub({ id: '2', currencyCode: 'EUR' })], 'EUR', now)!;
    expect(r.currencyCode).toBe('EUR');
    expect(r.count).toBe(1);
    expect(r.excluded).toBe(1);
  });
  it('ignores active rows', () => {
    const r = computeCancelledSavings([sub({}), sub({ id: 'x', isActive: true })], 'PLN', now)!;
    expect(r.count).toBe(1);
  });
});
