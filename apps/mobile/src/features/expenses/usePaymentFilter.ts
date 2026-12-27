import { useMemo } from 'react';
import type { Expense } from '@budget/shared-types';
import { useTranslation } from 'react-i18next';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { PAYMENT_METHOD_OPTIONS } from '@/features/expenses/paymentMethod';
import { cardOptions, countUntagged, type PaymentFilterValue } from '@/features/expenses/paymentFilter';

/** The "Paid by" filter's state and options, shared by the desktop bar and the phone filter sheet. */
export function usePaymentFilter(narrow?: (list: Expense[]) => Expense[]) {
  const { t } = useTranslation();
  const expenses = useExpenseStore((s) => s.expenses);
  const payment = useExpenseStore((s) => s.filters.payment ?? null);
  const dayRange = useExpenseStore((s) => s.filters.dayRange);
  // The untagged count follows every other filter.
  useExpenseStore((s) => s.filters);
  const setFilters = useExpenseStore((s) => s.setFilters);

  const live = useMemo(() => expenses.filter((e) => !e.isDeleted), [expenses]);
  const cards = useMemo(() => cardOptions(live), [live]);
  const anyTagged = useMemo(() => live.some((e) => !!e.paymentMethod), [live]);

  const untagged =
    payment && payment !== 'unspecified'
      ? countUntagged(
          (narrow ?? ((list: Expense[]) => list))(
            useExpenseStore.getState().getFilteredExpenses({ ignorePayment: true }),
          ),
        )
      : 0;

  const options: { value: PaymentFilterValue | null; label: string }[] = [
    { value: null, label: t('paymentMethod.filterAll') },
    ...PAYMENT_METHOD_OPTIONS.map((m) => ({ value: m, label: t(`paymentMethod.${m}`) })),
    ...cards,
    { value: 'unspecified' as const, label: t('paymentMethod.unspecified') },
  ];
  const selectedLabel = payment
    ? (options.find((o) => o.value === payment)?.label ?? t('paymentMethod.card'))
    : t('paymentMethod.filterAll');

  const setPayment = (value: PaymentFilterValue | null) => setFilters({ payment: value });
  const clearDayRange = () => {
    useIncomeStore.getState().setFilters({ dateRange: 'month' });
    setFilters({ dateRange: 'month' });
  };

  return {
    payment,
    setPayment,
    options,
    selectedLabel,
    /** Nothing to filter by until at least one expense carries a method. */
    available: anyTagged || !!payment,
    untagged,
    dayRange,
    clearDayRange,
  };
}
