jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('@/db/expenseRepository', () => ({
  loadDebtExpenses: jest.fn(),
  loadRepaymentExpensesForIncome: jest.fn().mockResolvedValue([]),
}));
jest.mock('@/db/incomeRepository', () => ({
  loadDebtIncomes: jest.fn().mockResolvedValue([]),
  loadRepaymentIncomesForExpense: jest.fn().mockResolvedValue([]),
}));
jest.mock('../expenseStore', () => ({ useExpenseStore: { getState: () => ({ expenses: [] }) } }));
jest.mock('../incomeStore', () => ({ useIncomeStore: { getState: () => ({ incomes: [] }) } }));
let mockAccountId: string | null = 'acc-1';
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccountId }) },
}));

import { loadDebtExpenses } from '@/db/expenseRepository';
import { useDebtStore } from '../debtStore';

describe('debtStore.loadDebts account race', () => {
  beforeEach(() => {
    mockAccountId = 'acc-1';
    useDebtStore.getState().reset();
  });

  it('stamps loadedAccountId for the loaded account', async () => {
    (loadDebtExpenses as jest.Mock).mockResolvedValueOnce([]);
    await useDebtStore.getState().loadDebts();
    expect(useDebtStore.getState().loadedAccountId).toBe('acc-1');
  });

  it('drops the result when the account switched mid-load', async () => {
    (loadDebtExpenses as jest.Mock).mockImplementationOnce(async () => {
      mockAccountId = 'acc-2';
      return [];
    });
    await useDebtStore.getState().loadDebts();
    const s = useDebtStore.getState();
    expect(s.loadedAccountId).toBeNull();
    expect(s.lentDebts).toEqual([]);
    expect(s.isLoading).toBe(false);
  });
});
