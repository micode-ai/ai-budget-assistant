/**
 * The month totals behind `totalThisMonth` / `expenseTotalsByCurrency`. No store access here.
 */
import type { Expense } from '@budget/shared-types';
import { financialMonth } from '@budget/shared-utils';
import { readAnchorDay } from '@/hooks/useFinancialMonth';
import { transactionDay } from '@/features/analytics/localDayKey';
import { filterConsumption } from '@/utils/consumption';

// Exported so this is directly unit-testable (see
// `__tests__/expenseTotalsByCurrency.test.ts`) — the model is
// `widgetData.test.ts`: call the real function and assert on what it produced,
// so deleting the `filterConsumption` call below makes the test fail.
/**
 * "This month" is the account's FINANCIAL month (salary on the 10th → 10th–9th,
 * calendar month without an anchor), the same window the budgets and the
 * Analytics month view use (ABA-778). Each row is placed by its calendar day
 * (`transactionDay`), so a server date-only row is not shifted west of UTC.
 */
export function computeExpenseTotalsByCurrency(expenses: Expense[], anchorDay: number | null = readAnchorDay(), now: Date = new Date()): Record<string, number> {
  const { start: startOfMonth, end: endOfMonth } = financialMonth(now, anchorDay);

  const totals: Record<string, number> = {};
  // filterConsumption drops split-receivable debt rows — the money already
  // left the account as the original receipt expense, so counting the
  // receivable too would double the spend for one bill. This feeds
  // `expenseTotalsByCurrency`/`totalThisMonth` -> `convertedExpenseTotal`,
  // which drives the home "Total expenses" widget and the savings-rate
  // calculation, so it must agree with the Analytics tab (which already goes
  // through `filterConsumption` via `useFilteredTransactions`). See
  // `src/utils/consumption.ts` for the full accounting rationale.
  filterConsumption(expenses)
    .filter((e) => !e.isDeleted)
    .filter((e) => {
      const expenseDate = transactionDay(e.date);
      return expenseDate >= startOfMonth && expenseDate <= endOfMonth;
    })
    .forEach((e) => {
      totals[e.currencyCode] = (totals[e.currencyCode] || 0) + e.amount;
    });
  return totals;
}

export function deriveExpenseTotals(expenses: Expense[], accountCurrency: string) {
  const expenseTotalsByCurrency = computeExpenseTotalsByCurrency(expenses);
  return { totalThisMonth: expenseTotalsByCurrency[accountCurrency] || 0, expenseTotalsByCurrency };
}
