import type { InstallmentPlan } from '@budget/shared-types';
import { scheduledForBudget } from '../scheduledForBudget';

const pay = (dueDate: string, amount: number, status = 'pending') => ({ dueDate, amount, status });
const plan = (over: object = {}) =>
  ({
    status: 'active',
    currencyCode: 'PLN',
    categoryId: 'bills',
    payments: [pay('2026-11-01', 474.1), pay('2026-12-01', 474.1, 'paid'), pay('2026-12-30', 691.2), pay('2027-01-01', 246)],
    ...over,
  }) as unknown as InstallmentPlan;

const month = (y: number, m: number) => ({ start: new Date(y, m - 1, 1), end: new Date(y, m, 0, 23, 59, 59) });
const TODAY = new Date(2026, 11, 29);
const all = { currencyCode: 'PLN', categories: null };

describe('scheduledForBudget', () => {
  it('counts what is unpaid by the end of the running period, an overdue payment included', () => {
    expect(scheduledForBudget([plan()], all, month(2026, 12), TODAY)).toBe(1165.3);
  });

  it('counts only its own payments in a future period and nothing in a past one', () => {
    expect(scheduledForBudget([plan()], all, month(2027, 1), TODAY)).toBe(246);
    expect(scheduledForBudget([plan()], all, month(2026, 11), TODAY)).toBe(0);
  });

  it('skips other categories, currencies and cancelled plans', () => {
    const food = { currencyCode: 'PLN', categories: new Set(['food']) };
    expect(scheduledForBudget([plan()], food, month(2026, 12), TODAY)).toBe(0);
    expect(scheduledForBudget([plan({ currencyCode: 'EUR' }), plan({ status: 'cancelled' })], all, month(2026, 12), TODAY)).toBe(0);
  });
});
