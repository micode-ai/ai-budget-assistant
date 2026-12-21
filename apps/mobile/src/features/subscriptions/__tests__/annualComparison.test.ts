import type { UserSubscription } from '@budget/shared-types';
import { compareAnnual, totalAnnualSaving } from '../annualComparison';

const sub = (o: Partial<UserSubscription>): UserSubscription =>
  ({ id: 'a', amount: 10, currencyCode: 'PLN', billingCycle: 'monthly', isActive: true, ...o }) as UserSubscription;

describe('compareAnnual', () => {
  it('computes saving and break-even', () => {
    const c = compareAnnual(30, 264)!;
    expect(c.yearlyCostMonthly).toBe(360);
    expect(c.saving).toBe(96);
    expect(c.savingPercent).toBe(27);
    expect(c.breakEvenMonths).toBe(9);
    expect(c.worthSwitching).toBe(true);
  });
  it('flags a dearer annual plan', () => {
    const c = compareAnnual(10, 130)!;
    expect(c.saving).toBe(-10);
    expect(c.worthSwitching).toBe(false);
    expect(c.breakEvenMonths).toBeNull();
  });
  it('rejects bad input', () => {
    expect(compareAnnual(0, 10)).toBeNull();
    expect(compareAnnual(10, NaN)).toBeNull();
  });
});

describe('totalAnnualSaving', () => {
  it('sums active monthly subs above the threshold', () => {
    const r = totalAnnualSaving(
      [sub({ id: 'a', amount: 30 }), sub({ id: 'b', amount: 10 }), sub({ id: 'c', amount: 10, isActive: false })],
      { a: 264, b: 119, c: 50 },
    );
    expect(r).toEqual({ total: 96, currencyCode: 'PLN', count: 1 });
  });
  it('ignores non-monthly and returns null for mixed currencies', () => {
    expect(totalAnnualSaving([sub({ billingCycle: 'yearly' })], { a: 1 })).toBeNull();
    expect(
      totalAnnualSaving([sub({ id: 'a', amount: 30 }), sub({ id: 'b', amount: 30, currencyCode: 'EUR' })], { a: 200, b: 200 }),
    ).toBeNull();
  });
});
