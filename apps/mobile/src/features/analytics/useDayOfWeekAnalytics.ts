import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFilteredTransactions } from './useFilteredTransactions';
import type { TimeRange, DayOfWeekSpending } from './useAnalytics';
import { transactionDay } from './localDayKey';
import { buildWeekdayPattern } from './weekdayPattern';

export function useDayOfWeekAnalytics(
  timeRange: TimeRange,
  currencyCode?: string,
  selectedMonth?: number,
  selectedYear?: number,
) {
  const { t } = useTranslation();
  const { filteredExpenses, getAmount, dateRange } = useFilteredTransactions(timeRange, currencyCode, selectedMonth, selectedYear);

  const dayOfWeekSpending = useMemo((): DayOfWeekSpending[] => {
    const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
    const days: DayOfWeekSpending[] = dayKeys.map((key, index) => ({
      dayIndex: index,
      dayLabel: t(`analytics.days.${key}`),
      totalAmount: 0,
      transactionCount: 0,
    }));

    filteredExpenses.forEach((expense) => {
      const dayIndex = transactionDay(expense.date).getDay();
      days[dayIndex].totalAmount += getAmount(expense);
      days[dayIndex].transactionCount += 1;
    });

    // Reorder Mon–Sun
    const ordered = [...days.slice(1), days[0]];

    const pattern = buildWeekdayPattern(
      filteredExpenses.map((e) => ({ day: transactionDay(e.date), amount: getAmount(e) })),
      dateRange.startDate,
      dateRange.endDate,
      new Date(),
    );
    return ordered.map((d, i) => ({
      ...d,
      averageAmount: pattern.days[i].average,
      share: pattern.days[i].share,
    }));
  }, [filteredExpenses, t, getAmount, dateRange]);

  return { dayOfWeekSpending };
}
