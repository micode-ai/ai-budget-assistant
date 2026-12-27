import { useTranslation } from 'react-i18next';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useAccountStore } from '@/stores/accountStore';
import { clearedProgress, uncheckedIds } from '@/features/expenses/clearedMark';
import { showAlert } from '@/utils/alert';

/** The "checked with the bank" counter, its bulk tick and the statement date range (ABA-944/999). */
export function useClearedControls() {
  const { t } = useTranslation();
  const setFilters = useExpenseStore((s) => s.setFilters);
  const range = useExpenseStore((s) => s.filters.statementRange);
  const markCleared = useExpenseStore((s) => s.markCleared);
  // Subscribe to the list so the counter follows every tick.
  useExpenseStore((s) => s.expenses);
  useExpenseStore((s) => s.filters);
  const canEdit = useAccountStore((s) => s.canEdit)();
  const periodRows = useExpenseStore.getState().getFilteredExpenses({ ignoreUnchecked: true });
  const { checked, total } = clearedProgress(periodRows);

  const clearRange = () => {
    useIncomeStore.getState().setFilters({ dateRange: 'month' });
    setFilters({ dateRange: 'month', uncheckedOnly: false });
  };

  const markAll = () => {
    const ids = uncheckedIds(periodRows);
    if (!ids) return;
    // showAlert, not Alert.alert: RN's Alert is a no-op on web.
    showAlert(t('expenses.clearedMarkAllTitle'), t('expenses.clearedMarkAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), onPress: () => void markCleared(ids) },
    ]);
  };

  return { checked, total, range, clearRange, markAll, canMarkAll: canEdit && checked < total };
}
