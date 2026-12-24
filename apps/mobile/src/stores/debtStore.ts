import { create } from 'zustand';
import { Platform } from 'react-native';
import type {
  DebtFollowUp,
  DebtSummary,
  DebtStatus,
  Expense,
  Income,
  UpdateDebtFollowUpDto,
} from '@budget/shared-types';
import { api } from '@/services/api';
import { loadDebtExpenses, loadRepaymentExpensesForIncome } from '@/db/expenseRepository';
import { loadDebtIncomes, loadRepaymentIncomesForExpense } from '@/db/incomeRepository';
import { useAccountStore } from './accountStore';
import { useExpenseStore } from './expenseStore';
import { useIncomeStore } from './incomeStore';

function computeStatus(remaining: number, dueDate?: Date): DebtStatus {
  if (remaining <= 0) return 'paid';
  if (dueDate && dueDate < new Date()) return 'overdue';
  return 'active';
}

interface DebtState {
  lentDebts: DebtSummary[];
  borrowedDebts: DebtSummary[];
  isLoading: boolean;
  error: string | null;
  /** The account the lists were last loaded for (null = not loaded / reset). */
  loadedAccountId: string | null;

  /** Reminder settings keyed by both the server id and the client id; null = not loaded. */
  followUps: Record<string, DebtFollowUp> | null;
  followUpsAccountId: string | null;

  loadDebts: () => Promise<void>;
  loadFollowUps: () => Promise<void>;
  setFollowUp: (debtId: string, dto: UpdateDebtFollowUpDto) => Promise<void>;
  getActiveDebts: (type?: 'lent' | 'borrowed') => DebtSummary[];
  getOverdueDebts: (type?: 'lent' | 'borrowed') => DebtSummary[];
  getTotalLentRemaining: () => number;
  getTotalBorrowedRemaining: () => number;
  reset: () => void;
}

export const useDebtStore = create<DebtState>()((set, get) => ({
  lentDebts: [],
  borrowedDebts: [],
  isLoading: false,
  error: null,
  loadedAccountId: null,

  followUps: null,
  followUpsAccountId: null,

  loadFollowUps: async () => {
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) return;
    if (get().followUpsAccountId !== accountId) set({ followUps: null, followUpsAccountId: null });
    try {
      const rows = await api.getDebtFollowUps();
      if (useAccountStore.getState().currentAccountId !== accountId) return;
      const followUps: Record<string, DebtFollowUp> = {};
      for (const row of rows) {
        followUps[row.debtId] = row;
        if (row.clientId) followUps[row.clientId] = row;
      }
      set({ followUps, followUpsAccountId: accountId });
    } catch (error) {
      // Offline: the settings stay unknown (or as last loaded) and are not presented as defaults.
      console.warn('[debtStore] follow-ups not loaded', error);
    }
  },

  setFollowUp: async (debtId, dto) => {
    const accountId = useAccountStore.getState().currentAccountId;
    const row = await api.setDebtFollowUp(debtId, dto);
    if (useAccountStore.getState().currentAccountId !== accountId) return;
    set((state) => ({
      followUps: {
        ...state.followUps,
        [debtId]: row,
        [row.debtId]: row,
        ...(row.clientId ? { [row.clientId]: row } : {}),
      },
    }));
  },

  loadDebts: async () => {
    set({ isLoading: true, error: null });
    try {
      const accountId = useAccountStore.getState().currentAccountId;
      if (!accountId) {
        set({ isLoading: false });
        return;
      }

      // Web has no real SQLite — the debt repository queries return []. Derive
      // debts from the in-memory expense/income stores (which the expense/income
      // stores populated from the server). Native keeps the SQLite path.
      const isWeb = Platform.OS === 'web';
      const memExpenses = isWeb ? useExpenseStore.getState().expenses : [];
      const memIncomes = isWeb ? useIncomeStore.getState().incomes : [];

      const getDebtExpenses = (): Promise<Expense[]> =>
        isWeb
          ? Promise.resolve(memExpenses.filter((e) => !e.isDeleted && e.isDebt))
          : loadDebtExpenses(accountId);
      const getDebtIncomes = (): Promise<Income[]> =>
        isWeb
          ? Promise.resolve(memIncomes.filter((i) => !i.isDeleted && i.isDebt))
          : loadDebtIncomes(accountId);
      const getRepaymentIncomesForExpense = (expenseId: string): Promise<Income[]> =>
        isWeb
          ? Promise.resolve(
              memIncomes.filter(
                (i) => !i.isDeleted && i.isDebtRepayment && i.relatedDebtExpenseId === expenseId,
              ),
            )
          : loadRepaymentIncomesForExpense(expenseId);
      const getRepaymentExpensesForIncome = (incomeId: string): Promise<Expense[]> =>
        isWeb
          ? Promise.resolve(
              memExpenses.filter(
                (e) => !e.isDeleted && e.isDebtRepayment && e.relatedDebtIncomeId === incomeId,
              ),
            )
          : loadRepaymentExpensesForIncome(incomeId);

      const [debtExpenses, debtIncomes] = await Promise.all([
        getDebtExpenses(),
        getDebtIncomes(),
      ]);

      // Compute lent summaries (expenses where isDebt=true)
      const lentDebts: DebtSummary[] = await Promise.all(
        debtExpenses.map(async (expense) => {
          const repayments = await getRepaymentIncomesForExpense(expense.id);
          const totalRepaid = repayments.reduce((s, r) => s + r.amount, 0);
          const remaining = expense.amount - totalRepaid;
          return {
            id: expense.id,
            type: 'lent' as const,
            contactName: expense.debtContactName || 'Unknown',
            originalAmount: expense.amount,
            currencyCode: expense.currencyCode,
            totalRepaid,
            remainingAmount: Math.max(0, remaining),
            status: computeStatus(remaining, expense.debtDueDate ? new Date(expense.debtDueDate) : undefined),
            dueDate: expense.debtDueDate ? new Date(expense.debtDueDate) : undefined,
            date: new Date(expense.date),
            description: expense.description,
            repayments: repayments.map((r) => ({
              id: r.id,
              amount: r.amount,
              date: new Date(r.date),
              description: r.description,
            })),
          };
        }),
      );

      // Compute borrowed summaries (incomes where isDebt=true)
      const borrowedDebts: DebtSummary[] = await Promise.all(
        debtIncomes.map(async (income) => {
          const repayments = await getRepaymentExpensesForIncome(income.id);
          const totalRepaid = repayments.reduce((s, r) => s + r.amount, 0);
          const remaining = income.amount - totalRepaid;
          return {
            id: income.id,
            type: 'borrowed' as const,
            contactName: income.debtContactName || 'Unknown',
            originalAmount: income.amount,
            currencyCode: income.currencyCode,
            totalRepaid,
            remainingAmount: Math.max(0, remaining),
            status: computeStatus(remaining, income.debtDueDate ? new Date(income.debtDueDate) : undefined),
            dueDate: income.debtDueDate ? new Date(income.debtDueDate) : undefined,
            date: new Date(income.date),
            description: income.description,
            repayments: repayments.map((r) => ({
              id: r.id,
              amount: r.amount,
              date: new Date(r.date),
              description: r.description,
            })),
          };
        }),
      );

      // The account may have switched while the repository reads were in flight; a result for
      // the old account must not be written under (or stamped as loaded for) the new one.
      if (useAccountStore.getState().currentAccountId !== accountId) {
        set({ isLoading: false });
        return;
      }
      // Deliberate asymmetry with the usage-seed gate: a failed seed is marked done (fails open,
      // the probe just reads the store), while a failed debt load leaves `loadedAccountId`
      // unchanged (fails closed: the For-you slot stays empty until the next load/refresh).
      set({ lentDebts, borrowedDebts, isLoading: false, loadedAccountId: accountId });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load debts',
        isLoading: false,
      });
    }
  },

  getActiveDebts: (type?: 'lent' | 'borrowed') => {
    const debts = type === 'lent' ? get().lentDebts : type === 'borrowed' ? get().borrowedDebts : [...get().lentDebts, ...get().borrowedDebts];
    return debts.filter((d) => d.status === 'active');
  },

  getOverdueDebts: (type?: 'lent' | 'borrowed') => {
    const debts = type === 'lent' ? get().lentDebts : type === 'borrowed' ? get().borrowedDebts : [...get().lentDebts, ...get().borrowedDebts];
    return debts.filter((d) => d.status === 'overdue');
  },

  getTotalLentRemaining: () =>
    get().lentDebts.reduce((s, d) => s + d.remainingAmount, 0),

  getTotalBorrowedRemaining: () =>
    get().borrowedDebts.reduce((s, d) => s + d.remainingAmount, 0),

  reset: () =>
    set({
      lentDebts: [],
      borrowedDebts: [],
      isLoading: false,
      error: null,
      loadedAccountId: null,
      followUps: null,
      followUpsAccountId: null,
    }),
}));
