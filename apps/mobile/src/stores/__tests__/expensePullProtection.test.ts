/**
 * ABA-1102 - a pull must not lose what the server does not have yet.
 */
import { pullAndMergeExpenses } from '../expenseSync';
import { api } from '../../services/api';
import * as expenseRepository from '../../db/expenseRepository';

jest.mock('../../db/client', () => ({
  withTransaction: jest.fn((fn: () => Promise<void>) => fn()),
  executeSql: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../db/syncMetadataRepository', () => ({
  setLastSyncTime: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/expenseRepository', () => ({
  loadAllExpenses: jest.fn().mockResolvedValue([]),
  upsertExpense: jest.fn().mockResolvedValue(undefined),
  softDeleteExpenseInDb: jest.fn().mockResolvedValue(undefined),
  updateExpenseInDb: jest.fn().mockResolvedValue(undefined),
  setExpenseServerId: jest.fn().mockResolvedValue(undefined),
  getReceiptImageFromDb: jest.fn().mockResolvedValue(null),
  loadExpenseSyncState: jest.fn().mockResolvedValue([]),
  loadUnsentExpenses: jest.fn().mockResolvedValue([]),
  loadPendingExpenseDeleteIds: jest.fn().mockResolvedValue([]),
  markExpenseDeleteSynced: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/receiptPartsRepository', () => ({
  getReceiptPartsFromDb: jest.fn().mockResolvedValue([]),
  readReceiptPartsStrict: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../db/expenseItemRepository', () => ({
  loadItemsByExpenseId: jest.fn().mockResolvedValue([]),
  upsertExpenseItem: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/tagRepository', () => ({ getRemovedTagIds: jest.fn().mockResolvedValue([]), getExpenseTagIndex: jest.fn().mockResolvedValue(new Map()), 
  insertExpenseTag: jest.fn().mockResolvedValue(undefined),
  getTagsForExpense: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../db/projectRepository', () => ({
  addExpenseToProject: jest.fn().mockResolvedValue(undefined),
  getProjectIdForExpense: jest.fn().mockResolvedValue(null),
  getAllProjectExpenseMappings: jest.fn().mockResolvedValue([]),
  upsertProject: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../features/receipt/serverSplits', () => ({
  mapServerSplits: jest.fn(),
}));

jest.mock('../../db/splitRepository', () => ({
  getSplitsForExpenses: jest.fn().mockResolvedValue(new Map()),
  replaceSplitsForExpense: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/categoryRepository', () => ({
  upsertCategory: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../services/api', () => ({
  api: {
    createExpense: jest.fn().mockResolvedValue({ id: 'srv-1' }),
    deleteExpense: jest.fn().mockResolvedValue(undefined),
    getExpenses: jest.fn().mockResolvedValue({ data: [] }),
  },
}));

jest.mock('../../services/encryptionHelper', () => ({
  keyForWrite: jest.fn(async () => null),
  canEncryptFor: jest.fn(() => false),
  maybeEncrypt: jest.fn((_entityType: string, data: Record<string, unknown>) =>
    Promise.resolve({ payload: data, encryptedPayload: undefined, encryptionKeyVersion: undefined }),
  ),
  maybeDecrypt: jest.fn(async (_t: string, row: unknown) => row),
}));

jest.mock('../../utils/location', () => ({
  parseServerLocation: jest.fn(),
}));

jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: 'acc-1' }) },
}));

jest.mock('../categoryStore', () => ({
  useCategoryStore: {
    getState: () => ({
      loadCategories: async () => undefined,
      getCategoryById: (id: string) => (id === 'cat-local' ? { id, name: 'Groceries' } : undefined),
    }),
  },
}));

jest.mock('../projectStore', () => ({
  useProjectStore: { getState: () => ({ loadProjects: async () => undefined }) },
}));

jest.mock('../authStore', () => ({ useAuthStore: { getState: () => ({ user: { id: 'u-1' } }) } }));

const mockApi = api as jest.Mocked<typeof api>;
const repo = expenseRepository as jest.Mocked<typeof expenseRepository>;

const local = (over: Record<string, unknown> = {}) =>
  ({
    id: 'exp-1', localId: 'exp-1', serverId: 'srv-1', accountId: 'acc-1', amount: 42, currencyCode: 'PLN',
    date: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'), source: 'manual',
    syncStatus: 'synced', isDeleted: false, ...over,
  }) as any;
const server = (over: Record<string, unknown> = {}) => ({
  id: 'srv-1', clientId: 'exp-1', accountId: 'acc-1', amount: 5, currencyCode: 'PLN',
  date: '2026-01-01', createdAt: '2026-01-01', updatedAt: '2026-01-01', ...over,
});

async function pull(rows: any[], result: unknown) {
  repo.loadAllExpenses.mockResolvedValue(rows);
  mockApi.getExpenses.mockResolvedValueOnce(result as never);
  let state: any = { expenses: [], lastPullAccountId: null };
  const set = (u: any) => { state = { ...state, ...(typeof u === 'function' ? u(state) : u) }; };
  await pullAndMergeExpenses(set as any, () => state, { force: true });
  // The merge ran to its end: a pull that threw half-way would pass every "not called" below.
  expect(state.lastPullAt).not.toBeNull();
  expect(state.lastPullAt).toBeDefined();
}

beforeEach(() => {
  jest.clearAllMocks();
  repo.loadExpenseSyncState.mockResolvedValue([]);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => (console.warn as jest.Mock).mockRestore());

it('pushes before it asks for the list', async () => {
  await pull([local({ syncStatus: 'pending' })], { data: [server()] });
  expect(mockApi.createExpense.mock.invocationCallOrder[0]).toBeLessThan(mockApi.getExpenses.mock.invocationCallOrder[0]);
});

it('keeps an edit whose push failed, instead of the server copy', async () => {
  mockApi.createExpense.mockRejectedValueOnce(Object.assign(new Error('HTTP 429'), { status: 429 }));
  repo.loadExpenseSyncState.mockResolvedValue([{ id: 'exp-1', syncStatus: 'pending', updatedAt: 1 }]);
  await pull([local({ syncStatus: 'pending' })], { data: [server(), server({ id: 'srv-2', clientId: 'exp-2' })] });
  expect(repo.upsertExpense.mock.calls.map(([e]) => e.id)).toEqual(['exp-2']);
});

it('keeps an edit made while the list was on its way', async () => {
  repo.loadExpenseSyncState
    .mockResolvedValueOnce([{ id: 'exp-1', syncStatus: 'synced', updatedAt: 1 }])
    .mockResolvedValue([{ id: 'exp-1', syncStatus: 'synced', updatedAt: 2 }]);
  await pull([local()], { data: [server()] });
  expect(repo.upsertExpense).not.toHaveBeenCalled();
});

it('deletes an acknowledged row the server dropped, and never a refused one', async () => {
  await pull([local(), local({ id: 'refused', serverId: undefined, syncStatus: 'error' })], { data: [] });
  expect(repo.softDeleteExpenseInDb.mock.calls.map((c) => c[0])).toEqual(['exp-1']);
});

it('sends again a row the server never acknowledged (app closed during its first push)', async () => {
  await pull([local({ serverId: undefined })], { data: [] });
  expect(repo.softDeleteExpenseInDb).not.toHaveBeenCalled();
  expect(repo.updateExpenseInDb).toHaveBeenCalledWith('exp-1', {}, expect.any(Date), 'pending');
});

it('leaves alone a row whose first push may still be running', async () => {
  await pull([local({ serverId: undefined, updatedAt: new Date() })], { data: [] });
  expect(repo.softDeleteExpenseInDb).not.toHaveBeenCalled();
  expect(repo.updateExpenseInDb).not.toHaveBeenCalled();
});

it('does not delete rows past the end of a capped list', async () => {
  await pull(
    [local({ id: 'older', date: new Date('2020-01-01') }), local({ id: 'gone', date: new Date('2026-02-01') })],
    { data: [server()], pagination: { total: 2 } },
  );
  expect(repo.softDeleteExpenseInDb.mock.calls.map((c) => c[0])).toEqual(['gone']);
});
