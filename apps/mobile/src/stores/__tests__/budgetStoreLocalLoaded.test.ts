let mockAccountId: string | null = 'acc-1';
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccountId }) },
}));
jest.mock('../expenseStore', () => ({ useExpenseStore: { getState: () => ({}), subscribe: jest.fn() } }));
jest.mock('@/db/budgetRepository', () => ({
  loadAllBudgets: jest.fn(),
  clearAllBudgets: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/db/budgetCategoryRepository', () => ({
  getAllocationsForBudget: jest.fn(() => Promise.resolve([])),
  clearAllBudgetCategories: jest.fn(() => Promise.resolve()),
}));
jest.mock('../budgetCrudActions', () => ({
  addBudgetAction: jest.fn(),
  updateBudgetAction: jest.fn(),
  deleteBudgetAction: jest.fn(),
}));
jest.mock('../budgetSync', () => ({
  syncPendingBudgetsAction: jest.fn(() => Promise.resolve()),
  syncBudgetsFromServer: jest.fn(),
  loadBudgetHistoryAction: jest.fn(),
}));

jest.mock('../budgetProgress', () => ({
  computeBudgetProgress: jest.fn(),
  computeMonthlyBudgetSummary: jest.fn(),
}));

import { loadAllBudgets } from '@/db/budgetRepository';
import { syncBudgetsFromServer } from '../budgetSync';
import { useBudgetStore } from '../budgetStore';

const localRead = loadAllBudgets as unknown as jest.Mock;
const serverPull = syncBudgetsFromServer as unknown as jest.Mock;
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe('budgetStore local-read readiness (localLoadedAccountId)', () => {
  beforeEach(() => {
    mockAccountId = 'acc-1';
    localRead.mockReset();
    serverPull.mockReset();
    useBudgetStore.getState().reset();
  });

  // Catches: Plan's native Budgets card skeletoning on a stalled pull while SQLite already answered.
  it('stamps the account once the local read lands, before the server pull settles', async () => {
    localRead.mockResolvedValueOnce([{ id: 'b1' }]);
    serverPull.mockImplementationOnce(() => new Promise(() => {}));
    void useBudgetStore.getState().loadBudgets();
    await flush();
    const s = useBudgetStore.getState();
    expect(s.localLoadedAccountId).toBe('acc-1');
    expect(s.loadedAccountId).toBeNull();
    expect(s.isLoading).toBe(true);
  });

  // Catches: another account's SQLite rows counted as this account's.
  it('does not stamp when the account changed during the local read', async () => {
    localRead.mockImplementationOnce(async () => {
      mockAccountId = 'acc-2';
      return [];
    });
    await useBudgetStore.getState().loadBudgets();
    expect(useBudgetStore.getState().localLoadedAccountId).toBeNull();
  });

  // Catches: a superseded load stamping over a newer one.
  it('does not stamp from a superseded load', async () => {
    let releaseFirst!: (v: unknown[]) => void;
    localRead.mockImplementationOnce(() => new Promise((res) => { releaseFirst = res; }));
    localRead.mockImplementationOnce(() => new Promise(() => {}));
    serverPull.mockResolvedValue(undefined);
    void useBudgetStore.getState().loadBudgets();
    await flush();
    void useBudgetStore.getState().loadBudgets();
    await flush();
    releaseFirst([]);
    await flush();
    expect(useBudgetStore.getState().localLoadedAccountId).toBeNull();
  });

  // Catches: a local stamp surviving sign-out.
  it('reset clears the stamp', async () => {
    localRead.mockResolvedValueOnce([]);
    serverPull.mockResolvedValueOnce(undefined);
    await useBudgetStore.getState().loadBudgets();
    expect(useBudgetStore.getState().localLoadedAccountId).toBe('acc-1');
    useBudgetStore.getState().reset();
    expect(useBudgetStore.getState().localLoadedAccountId).toBeNull();
  });

  // Catches: a failed local read reading as loaded.
  it('a failed local read stamps nothing and records the error', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    localRead.mockRejectedValueOnce(new Error('sqlite'));
    await useBudgetStore.getState().loadBudgets();
    expect(useBudgetStore.getState().localLoadedAccountId).toBeNull();
    expect(useBudgetStore.getState().errorAccountId).toBe('acc-1');
    err.mockRestore();
  });
});
