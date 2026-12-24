import { router } from 'expo-router';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useImportStore } from '@/stores/importStore';
import { useFirstRunStore } from '@/stores/firstRunStore';
import type { StatementRange } from './statementCheck';

/** Leave the import flow for the transactions list, showing what the statement did not confirm. */
export function openStatementLeftovers(range: StatementRange): void {
  if (useImportStore.getState().origin === 'onboarding') useFirstRunStore.getState().markSeen();
  useImportStore.getState().setOrigin(null);
  // Every other filter off, or leftovers would be missing from the list without saying so.
  const common = { dateRange: 'all' as const, categoryId: null, searchQuery: '' };
  useIncomeStore.getState().setFilters(common);
  useExpenseStore.getState().setFilters({
    ...common,
    merchants: [],
    recurringOnly: false,
    payment: null,
    uncheckedOnly: true,
    statementRange: range,
  });
  router.replace({ pathname: '/(tabs)/expenses', params: { tab: 'expenses' } });
}
