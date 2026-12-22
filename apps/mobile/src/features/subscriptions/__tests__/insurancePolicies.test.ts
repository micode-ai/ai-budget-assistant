import type { UserSubscription } from '@budget/shared-types';
import { isValidDateInput, sortPolicies, yearlyPremium } from '../insurancePolicies';
import { computeCancelledSavings } from '../cancelledSavings';

const sub = (over: Partial<UserSubscription>) =>
  ({ id: 'x', amount: 100, billingCycle: 'monthly', isActive: true, monthlyEquivalent: 100, currencyCode: 'PLN', ...over }) as UserSubscription;

describe('insurance policies', () => {
  it('accepts only real dates', () => {
    expect(isValidDateInput('2027-02-28')).toBe(true);
    expect(isValidDateInput('2027-02-30')).toBe(false);
    expect(isValidDateInput('28.02.2027')).toBe(false);
  });

  it('keeps policies only, active and soonest first', () => {
    const list = sortPolicies([
      sub({ id: 'plain' }),
      sub({ id: 'undated', policyType: 'life' }),
      sub({ id: 'lapsed', policyType: 'car', isActive: false, renewalDate: '2027-01-01' }),
      sub({ id: 'soon', policyType: 'home', renewalDate: '2027-01-05' }),
    ]);
    expect(list.map((s) => s.id)).toEqual(['soon', 'undated', 'lapsed']);
  });

  it('annualises the premium', () => {
    expect(yearlyPremium(sub({}))).toBe(1200);
    expect(yearlyPremium(sub({ billingCycle: 'yearly' }))).toBe(100);
  });

  it('does not count a replaced policy as a cancellation saving', () => {
    expect(computeCancelledSavings([sub({ isActive: false, policyType: 'car' })], 'PLN')).toBeNull();
  });
});
