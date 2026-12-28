import { findPeriodOverride, resolveAllocationLimit, resolvePeriodLimit } from './budget-period-limit';

const december = [new Date(2026, 11, 1), new Date(2026, 11, 31, 23, 59, 59, 999)] as const;
const january = [new Date(2027, 0, 1), new Date(2027, 0, 31, 23, 59, 59, 999)] as const;

const budget = {
  amount: '1000.00',
  period: 'monthly',
  periodOverrides: [{ periodStart: new Date('2026-12-01T00:00:00Z'), period: 'monthly', amount: '1500.00' }],
};

describe('budget period limit', () => {
  it('uses the override in its window and the base amount after it', () => {
    expect(resolvePeriodLimit(budget, ...december)).toBe(1500);
    expect(resolvePeriodLimit(budget, ...january)).toBe(1000);
  });

  it('accepts a date string as the API sends it', () => {
    const fromApi = {
      ...budget,
      periodOverrides: [{ periodStart: '2026-12-01T00:00:00.000Z', period: 'monthly', amount: 700 }],
    };
    expect(resolvePeriodLimit(fromApi, ...december)).toBe(700);
  });

  it('keeps the override after the financial month moves', () => {
    expect(
      resolvePeriodLimit(budget, new Date(2026, 10, 10), new Date(2026, 11, 9, 23, 59, 59, 999)),
    ).toBe(1500);
  });

  it('ignores a row of another period type', () => {
    expect(findPeriodOverride({ ...budget, period: 'weekly' }, ...december)).toBeUndefined();
  });

  it('takes the later of two rows in one window', () => {
    const two = {
      ...budget,
      periodOverrides: [
        { periodStart: '2026-12-10', period: 'monthly', amount: 2 },
        { periodStart: '2026-12-01', period: 'monthly', amount: 1 },
      ],
    };
    expect(resolvePeriodLimit(two, ...december)).toBe(2);
  });

  it('moves a lone allocation with the limit and leaves several alone', () => {
    expect(resolveAllocationLimit('1000.00', 1, '1000.00', 1500)).toBe(1500);
    expect(resolveAllocationLimit('400.00', 1, '1000.00', 1500)).toBe(400);
    expect(resolveAllocationLimit('1000.00', 2, '1000.00', 1500)).toBe(1000);
  });
});
