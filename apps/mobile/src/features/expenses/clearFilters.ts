import type { ExpenseFilters } from '@/stores/expenseStore.types';

/** Everything that narrows the expense list besides its period and the search. */
export const CLEARED_EXPENSE_FILTERS = {
  categoryId: null,
  merchants: [] as string[],
  payment: null,
  uncheckedOnly: false,
  recurringOnly: false,
} satisfies Partial<ExpenseFilters>;

export const hasFixedDates = (f: ExpenseFilters): boolean => !!f.statementRange || !!f.dayRange;

/**
 * Is an empty list the filters' doing? The period alone does not count: a month with no expenses is
 * a plain empty list, and there is nothing to clear.
 */
export function narrowsExpenses(f: ExpenseFilters): boolean {
  return (
    f.categoryId !== null ||
    f.merchants.length > 0 ||
    !!f.payment ||
    !!f.uncheckedOnly ||
    !!f.recurringOnly ||
    hasFixedDates(f) ||
    f.searchQuery.trim() !== ''
  );
}

/** The update that undoes `narrowsExpenses`. The period stays; fixed dates, which replace it, give way to the month. */
export function clearedExpenseFilters(f: ExpenseFilters): Partial<ExpenseFilters> {
  return {
    ...CLEARED_EXPENSE_FILTERS,
    searchQuery: '',
    ...(hasFixedDates(f) ? { dateRange: 'month' as const } : {}),
  };
}
