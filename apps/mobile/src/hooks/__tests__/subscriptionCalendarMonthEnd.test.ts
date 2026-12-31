import type { UserSubscription } from '@budget/shared-types';
import { getRenewalsInMonth } from '../useSubscriptionCalendar';

const sub = (nextRenewalDate: string, renewalDay?: number) =>
  ({ nextRenewalDate, renewalDay, billingCycle: 'monthly' }) as UserSubscription;

describe('subscription calendar at a month end (ABA-1129)', () => {
  it('shows a charge on the 31st once in every month', () => {
    const days = [1, 2, 3, 4, 5].map((month) => getRenewalsInMonth(sub('2027-01-31'), 2027, month));
    expect(days).toEqual([[31], [28], [31], [30], [31]]);
  });

  it('uses the stored day when the next charge falls in February', () => {
    expect(getRenewalsInMonth(sub('2027-02-28', 31), 2027, 1)).toEqual([31]);
    expect(getRenewalsInMonth(sub('2027-02-28', 31), 2027, 3)).toEqual([31]);
    expect(getRenewalsInMonth(sub('2027-02-28'), 2027, 3)).toEqual([28]);
  });
});
