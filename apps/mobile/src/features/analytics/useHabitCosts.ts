import { useMemo } from 'react';
import { useExpenseStore } from '@/stores/expenseStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { filterConsumption } from '@/utils/consumption';
import { transactionDay } from './localDayKey';
import { buildHabits, type Habit } from './habitCost';

/**
 * Habit cost (docs/contracts/habit-cost-annualizer.md): trailing 90 days,
 * independent of the Analytics period picker, in the display currency.
 */
export function useHabitCosts(currencyCode: string): Habit[] {
  const { expenses } = useExpenseStore();
  const { rates } = useExchangeRateStore();

  return useMemo(() => {
    const rows = filterConsumption(expenses)
      .filter((e) => !e.isDeleted)
      .map((e) => ({
        merchant: e.merchant,
        amount: convertAmount(e.amount, e.currencyCode, currencyCode, rates),
        day: transactionDay(e.date),
      }));
    return buildHabits(rows, new Date());
  }, [expenses, rates, currencyCode]);
}
