import { useMemo } from 'react';
import { useFilteredTransactions } from './useFilteredTransactions';
import { buildParentOf, normalizeCategoryKeys } from './buildParentOf';
import { groupExpensesByCategory } from './categoryGrouping';
import { comparablePreviousWindow, inWindow } from './periodWindows';
import { buildMonthMovers, type MonthMovers } from './monthMovers';
import { transactionDay } from './localDayKey';
import type { TimeRange } from './useAnalytics';

export interface MonthMoversAnalytics extends MonthMovers {
  currentTotal: number;
  previousTotal: number;
  /** The month is in progress, so the previous one is cut to the same days. */
  partial: boolean;
}

/**
 * "What changed" versus the previous month: the categories that moved most
 * (month view only). Same currency filter, conversion, split attribution and
 * same-days rule as the rest of the tab. `null` outside the month view, with
 * no spend in the comparison window (no baseline), or when nothing moved.
 */
export function useMonthMovers(
  timeRange: TimeRange,
  currencyCode?: string,
  selectedMonth?: number,
  selectedYear?: number,
): MonthMoversAnalytics | null {
  const { expenses, filteredExpenses, categories, toDisplayCurrency, dateRange, anchorDay } = useFilteredTransactions(
    timeRange,
    currencyCode,
    selectedMonth,
    selectedYear,
  );

  return useMemo(() => {
    if (timeRange !== 'month') return null;
    const window = comparablePreviousWindow(timeRange, dateRange, new Date(), anchorDay);
    const previousExpenses = expenses.filter((e) => {
      if (e.isDeleted) return false;
      if (currencyCode && e.currencyCode !== currencyCode) return false;
      return inWindow(transactionDay(e.date), window);
    });
    const previousMap = normalizeCategoryKeys(groupExpensesByCategory(previousExpenses, toDisplayCurrency), categories);
    const previousTotal = [...previousMap.values()].reduce((s, v) => s + v, 0);
    if (previousTotal <= 0) return null;

    const currentMap = normalizeCategoryKeys(groupExpensesByCategory(filteredExpenses, toDisplayCurrency), categories);
    const currentTotal = [...currentMap.values()].reduce((s, v) => s + v, 0);

    const movers = buildMonthMovers(currentMap, previousMap, buildParentOf(categories));
    if (movers.increases.length === 0 && movers.decreases.length === 0) return null;
    return { ...movers, currentTotal, previousTotal, partial: window.partial };
  }, [timeRange, dateRange, anchorDay, expenses, filteredExpenses, categories, currencyCode, toDisplayCurrency]);
}
