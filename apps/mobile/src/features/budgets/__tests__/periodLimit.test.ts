import type { Budget } from '@budget/shared-types';
import { periodLimitSlots } from '../periodLimit';

const budget = {
  period: 'monthly',
  amount: 1000,
  periodOverrides: [{ id: 'o1', periodStart: '2030-01-01', period: 'monthly', amount: 1500 }],
} as unknown as Budget;

describe('periodLimitSlots', () => {
  beforeAll(() => jest.useFakeTimers().setSystemTime(new Date(2029, 11, 15)));
  afterAll(() => jest.useRealTimers());

  it('offers the current window and the next one', () => {
    const [viewed, next] = periodLimitSlots(budget, new Date(), null);

    expect(viewed).toMatchObject({ kind: 'viewed', periodStart: '2029-12-01', editable: true });
    expect(viewed.override).toBeUndefined();
    expect(next).toMatchObject({ kind: 'next', periodStart: '2030-01-01' });
    expect(next.override?.amount).toBe(1500);
  });

  it('only shows a finished window', () => {
    const slots = periodLimitSlots(budget, new Date(2029, 9, 15), null);

    expect(slots).toHaveLength(1);
    expect(slots[0].editable).toBe(false);
  });

  it('offers nothing for a custom budget', () => {
    expect(periodLimitSlots({ ...budget, period: 'custom' }, new Date(), null)).toEqual([]);
  });
});
