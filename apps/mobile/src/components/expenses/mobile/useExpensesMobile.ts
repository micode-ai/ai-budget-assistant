import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useVehicles } from '@/features/vehicles/useVehicles';
import { usePets } from '@/features/pets/usePets';
import { useExpensesScreenData } from '@/features/expenses/useExpensesScreenData';
import { summariseSelection } from '@/features/expenses/selectionTotal';
import { useExchangeRateStore } from '@/stores/exchangeRateStore';
import { useIncomeDocumentMarks } from '@/hooks/useIncomeDocumentMarks';
import { useCommentCounts } from '@/features/transactionComments/useTransactionComments';
import { pickScreenSlot, TRANSACTIONS_SLOT_ORDER } from '@/features/contextHints/pickScreenSlot';
import { useSavedFilterHint } from '@/features/contextHints/useSavedFilterHint';
import { sortByAmount, type TransactionSort } from '@/features/expenses/amountSort';
import { isHiddenExpense } from '@/features/expenses/privateExpense';
import { useAuthStore } from '@/stores/authStore';

const NO_ROWS: { id: string }[] = [];

/** Everything the phone Transactions screen reads: screen data plus the phone-only derived state. */
export function useExpensesMobile() {
  // Car costs (ABA-805): the bulk action shows only on an account with a vehicle.
  const { vehicles } = useVehicles();
  // Pet costs (ABA-831): likewise only on an account with a pet.
  const { pets } = usePets();
  const data = useExpensesScreenData();
  const { expenses, incomes, activeTab, multiSelect, baseCurrency, savedViewState } = data;

  const rates = useExchangeRateStore((s) => s.rates);
  const selectionTotal = useMemo(
    () => summariseSelection(expenses, multiSelect.selectedIds, baseCurrency, rates),
    [expenses, multiSelect.selectedIds, baseCurrency, rates],
  );

  // The order of the list only: totals, the map and the selection read the unsorted rows.
  const [sort, setSort] = useState<TransactionSort>('newest');
  const userId = useAuthStore((s) => s.user?.id);
  const listedExpenses = sortByAmount(
    expenses,
    sort,
    (e) => ({ ...e, hidden: isHiddenExpense(e, userId) }),
    baseCurrency,
    rates,
  );
  const listedIncomes = sortByAmount(incomes, sort, (i) => i, baseCurrency, rates);

  // Comment badges (ABA-917): one batched count call for the list on screen.
  useCommentCounts('expense', activeTab === 'expenses' ? expenses : NO_ROWS);
  useCommentCounts('income', activeTab === 'expenses' ? NO_ROWS : incomes);
  useIncomeDocumentMarks(activeTab === 'expenses' ? 0 : incomes.length);

  // One hint per screen: the post-save top slot ranks above H6 under the merchant filter.
  const [topHintShown, setTopHintShown] = useState(false);
  const onTopHintShown = useCallback((shown: boolean) => setTopHintShown(shown), []);
  // H14 under the saved-view chips ranks between them (TRANSACTIONS_SLOT_ORDER).
  const filterVisit = useSavedFilterHint(savedViewState);
  const [savedViewsHintShown, setSavedViewsHintShown] = useState(false);
  const onSavedViewsHintShown = useCallback((shown: boolean) => setSavedViewsHintShown(shown), []);
  const screenHintSlot = pickScreenSlot(TRANSACTIONS_SLOT_ORDER, {
    transactionsTop: topHintShown,
    savedViews: savedViewsHintShown,
    merchantFilter: true,
  });
  const [savedViewsHintNode, setSavedViewsHintNode] = useState<React.ReactNode | null>(null);
  const onSavedViewsHintNode = useCallback((n: React.ReactNode | null) => setSavedViewsHintNode(n), []);

  return {
    ...data,
    sort,
    setSort,
    listedExpenses,
    listedIncomes,
    vehicles,
    pets,
    selectionTotal,
    filterVisit,
    onTopHintShown,
    onSavedViewsHintShown,
    onSavedViewsHintNode,
    savedViewsHintNode,
    merchantHintSuppressed: screenHintSlot !== 'merchantFilter',
    savedViewsHintSuppressed: screenHintSlot !== 'savedViews',
  };
}
