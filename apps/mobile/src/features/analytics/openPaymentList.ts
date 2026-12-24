import { router } from 'expo-router';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import type { PaymentFilterValue } from '@/features/expenses/paymentFilter';
import { localDayKey } from './localDayKey';

/** From a slice of the payment breakdown to the transaction list showing exactly those rows. */
export function openPaymentList(payment: PaymentFilterValue, range: { startDate: Date; endDate: Date }): void {
  // Every other filter off, or the list's total would not be the slice's total.
  const common = { dateRange: 'all' as const, categoryId: null, searchQuery: '' };
  useIncomeStore.getState().setFilters(common);
  useExpenseStore.getState().setFilters({
    ...common,
    merchants: [],
    recurringOnly: false,
    uncheckedOnly: false,
    statementRange: undefined,
    payment,
    dayRange: { from: localDayKey(range.startDate), to: localDayKey(range.endDate) },
  });
  router.push({ pathname: '/(tabs)/expenses', params: { tab: 'expenses' } });
}
