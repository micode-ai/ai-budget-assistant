/**
 * H8's action wired to the stores and the API: the paired rows are re-read before anything is
 * written, and the current account's row is deleted on the server (awaited) before the device copy
 * is dropped — a failed DELETE leaves the row in the store and is reported as `partial`.
 */
import type { MirrorPair } from '@budget/shared-types';
import { runMirrorTransfer } from '../runMirrorTransfer';
import { transferValuesFromPair } from '../mirrorTransfer';
import { api } from '../../../services/api';
import { softDeleteExpenseInDb } from '../../../db/expenseRepository';
import { showAlert } from '../../../utils/alert';

type Row = { id: string; serverId?: string; accountId: string; amount: number; currencyCode: string };

function fakeStore<S extends object>(initial: S) {
  let state = initial;
  return {
    getState: () => state,
    setState: (fn: (s: S) => Partial<S>) => {
      state = { ...state, ...fn(state) };
    },
    reset: (s: S) => {
      state = s;
    },
  };
}

const mockExpenseStore = fakeStore<{ expenses: Row[] }>({ expenses: [] });
const mockIncomeStore = fakeStore<{ incomes: Row[] }>({ incomes: [] });
const mockAddTransferAwaited = jest.fn();

// Getters: the factories run before the fakes above are initialised (jest.mock is hoisted).
jest.mock('../../../stores/expenseStore', () => ({
  get useExpenseStore() {
    return mockExpenseStore;
  },
}));
jest.mock('../../../stores/incomeStore', () => ({
  get useIncomeStore() {
    return mockIncomeStore;
  },
}));
jest.mock('../../../stores/accountStore', () => ({
  useAccountStore: {
    getState: () => ({
      currentAccountId: 'A',
      canEdit: () => true,
      accounts: [
        { id: 'A', myRole: 'owner' },
        { id: 'B', myRole: 'owner' },
      ],
    }),
  },
}));
jest.mock('../../../stores/walletStore', () => ({
  useWalletStore: {
    getState: () => ({
      addTransferAwaited: (d: unknown) => mockAddTransferAwaited(d),
      loadWallet: jest.fn().mockResolvedValue(undefined),
    }),
  },
}));
jest.mock('../../../stores/contextHintStore', () => ({
  useContextHintStore: { getState: () => ({ dismiss: jest.fn() }) },
}));
jest.mock('../useContextHints', () => ({ invalidateContextHints: jest.fn() }));
jest.mock('../../../utils/alert', () => ({ showAlert: jest.fn() }));
jest.mock('../../../db/expenseRepository', () => ({ softDeleteExpenseInDb: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../../db/incomeRepository', () => ({ softDeleteIncomeInDb: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../../services/api', () => ({
  api: {
    getExpense: jest.fn(),
    getIncome: jest.fn(),
    deleteExpense: jest.fn(),
    deleteIncome: jest.fn(),
  },
}));

const pair: MirrorPair = {
  expense: { id: 'e1', clientId: 'ce1', accountId: 'A', accountName: 'Main', date: '2026-11-20', description: null },
  income: { id: 'i1', clientId: 'ci1', accountId: 'B', accountName: 'Savings', date: '2026-11-21', description: null },
  amount: 250,
  currencyCode: 'PLN',
};
const values = transferValuesFromPair(pair);
const t = (k: string) => k;
const mocked = api as unknown as Record<'getExpense' | 'getIncome' | 'deleteExpense' | 'deleteIncome', jest.Mock>;

const localExpense: Row = { id: 'ce1', serverId: 'e1', accountId: 'A', amount: 250, currencyCode: 'PLN' };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockExpenseStore.reset({ expenses: [localExpense] });
  mockIncomeStore.reset({ incomes: [] });
  mockAddTransferAwaited.mockResolvedValue({ status: 'saved' });
  mocked.getIncome.mockResolvedValue({ id: 'i1', accountId: 'B', amount: '250.00', currencyCode: 'PLN' });
  mocked.deleteExpense.mockResolvedValue(undefined);
  mocked.deleteIncome.mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('runMirrorTransfer', () => {
  it('done: the other row re-read in its account, both deleted by server PK, the device copy dropped once', async () => {
    expect(await runMirrorTransfer(pair, values, t)).toBe('done');
    expect(mocked.getIncome).toHaveBeenCalledWith('i1', { accountId: 'B' });
    expect(mocked.deleteIncome).toHaveBeenCalledWith('i1', { accountId: 'B' });
    expect(mocked.deleteExpense).toHaveBeenCalledTimes(1);
    expect(mocked.deleteExpense).toHaveBeenCalledWith('e1', { accountId: 'A' });
    expect(mockExpenseStore.getState().expenses).toEqual([]);
    expect(softDeleteExpenseInDb).toHaveBeenCalledWith('ce1', expect.any(Date), 'synced');
  });

  it('a rejected server delete of the current row is partial and the store row stays', async () => {
    mocked.deleteExpense.mockRejectedValue(new Error('Failed to fetch'));
    expect(await runMirrorTransfer(pair, values, t)).toBe('partial');
    expect(mockExpenseStore.getState().expenses).toEqual([localExpense]);
    expect(softDeleteExpenseInDb).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith('transfer.title', 'contextHints.mirrorPartial');
  });

  it('the other row no longer paired (another amount) records and deletes nothing', async () => {
    mocked.getIncome.mockResolvedValue({ id: 'i1', accountId: 'B', amount: 260, currencyCode: 'PLN' });
    expect(await runMirrorTransfer(pair, values, t)).toBe('failed');
    expect(mockAddTransferAwaited).not.toHaveBeenCalled();
    expect(mocked.deleteIncome).not.toHaveBeenCalled();
    expect(mocked.deleteExpense).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith('common.error', 'contextHints.mirrorFailed');
  });

  it('the other row gone (404) records and deletes nothing', async () => {
    mocked.getIncome.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }));
    expect(await runMirrorTransfer(pair, values, t)).toBe('failed');
    expect(mockAddTransferAwaited).not.toHaveBeenCalled();
    expect(mocked.deleteIncome).not.toHaveBeenCalled();
  });

  it('the current row edited in the store records and deletes nothing', async () => {
    mockExpenseStore.reset({ expenses: [{ ...localExpense, amount: 99 }] });
    expect(await runMirrorTransfer(pair, values, t)).toBe('failed');
    expect(mockAddTransferAwaited).not.toHaveBeenCalled();
    expect(mocked.getExpense).not.toHaveBeenCalled();
    expect(mocked.deleteExpense).not.toHaveBeenCalled();
  });

  it('the current row not in the store (web, not loaded) is re-read on the server', async () => {
    mockExpenseStore.reset({ expenses: [] });
    mocked.getExpense.mockResolvedValue({ id: 'e1', accountId: 'A', amount: 250, currencyCode: 'EUR' });
    expect(await runMirrorTransfer(pair, values, t)).toBe('failed');
    expect(mocked.getExpense).toHaveBeenCalledWith('e1', { accountId: 'A' });
    expect(mockAddTransferAwaited).not.toHaveBeenCalled();
  });

  it('values that no longer move the pair money between its accounts run nothing', async () => {
    expect(await runMirrorTransfer(pair, { ...values, fromAccountId: 'C', toAccountId: 'D' }, t)).toBe('failed');
    expect(mockAddTransferAwaited).not.toHaveBeenCalled();
    expect(mocked.deleteExpense).not.toHaveBeenCalled();
    expect(mocked.deleteIncome).not.toHaveBeenCalled();
  });
});
