import type { ExpenseFilters } from '@/stores/expenseStore.types';
import { clearedExpenseFilters, narrowsExpenses } from '../clearFilters';

const base: ExpenseFilters = { dateRange: 'week', categoryId: null, merchants: [], searchQuery: '' };
const range = { from: '2026-12-01', to: '2026-12-02' };
const narrowed: Partial<ExpenseFilters>[] = [
  { categoryId: 'c1' },
  { merchants: ['Auchan'] },
  { payment: 'cash' },
  { uncheckedOnly: true },
  { recurringOnly: true },
  { searchQuery: 'milk' },
];

describe('clearFilters', () => {
  it('does not treat the period or a blank search as a filter', () => {
    expect(narrowsExpenses(base)).toBe(false);
    expect(narrowsExpenses({ ...base, searchQuery: '  ' })).toBe(false);
  });
  it.each(narrowed)('sees and undoes %p, keeping the period', (patch) => {
    const f = { ...base, ...patch };
    expect(narrowsExpenses(f)).toBe(true);
    const after = { ...f, ...clearedExpenseFilters(f) };
    expect(narrowsExpenses(after)).toBe(false);
    expect(after.dateRange).toBe('week');
  });
  it('replaces fixed dates with the month', () => {
    const f = { ...base, dayRange: range };
    expect(narrowsExpenses(f)).toBe(true);
    expect(clearedExpenseFilters(f).dateRange).toBe('month');
  });
});
