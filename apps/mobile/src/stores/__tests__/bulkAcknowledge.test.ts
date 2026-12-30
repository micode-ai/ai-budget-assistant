jest.mock('@/db/expenseRepository', () => ({
  updateExpenseInDb: jest.fn().mockResolvedValue(undefined),
  softDeleteExpenseInDb: jest.fn(),
  bulkRenameMerchant: jest.fn(),
  bulkMergeMerchants: jest.fn(),
}));
jest.mock('@/db/tagRepository', () => ({ insertExpenseTag: jest.fn() }));
jest.mock('@/db/projectRepository', () => ({ addExpenseToProject: jest.fn(), setProjectForExpenses: jest.fn() }));
jest.mock('@/services/api', () => ({ api: { bulkUpdateExpenses: jest.fn(), markExpensesCleared: jest.fn() } }));
jest.mock('../accountStore', () => ({ useAccountStore: { getState: () => ({ currentAccountId: 'acc' }) } }));
jest.mock('@/features/projects/bulkAssignProject', () => ({ chunkAssignIds: jest.fn() }));

import { api } from '@/services/api';
import { updateExpenseInDb } from '@/db/expenseRepository';
import { createExpenseBulkActions } from '../expenseBulkActions';

const bulk = api.bulkUpdateExpenses as jest.Mock;
const cleared = api.markExpensesCleared as jest.Mock;

function setup() {
  let state: any = {
    expenses: [
      { id: 'a', syncStatus: 'synced', updatedAt: new Date(1) },
      { id: 'b', syncStatus: 'pending', updatedAt: new Date(1) },
    ],
  };
  const set = (p: any) => {
    state = { ...state, ...(typeof p === 'function' ? p(state) : p) };
  };
  const actions = createExpenseBulkActions(set as never, (() => state) as never);
  return { actions, set, statuses: () => state.expenses.map((e: any) => e.syncStatus) };
}

beforeEach(() => jest.clearAllMocks());

describe('bulk edits', () => {
  it('releases the rows the server saved, but not one with an earlier unsent edit', async () => {
    bulk.mockResolvedValue({ updated: 2, complete: true });
    const { actions, statuses } = setup();
    await actions.bulkUpdateExpenses(['a', 'b'], { categoryId: 'c' }, { awaitServer: true });
    expect(statuses()).toEqual(['synced', 'pending']);
    expect(updateExpenseInDb).toHaveBeenLastCalledWith('a', {}, expect.any(Date), 'synced');
  });

  it.each([
    ['a category the server did not know', { updated: 1, complete: false }],
    ['a row the server did not have', { updated: 0, complete: true }],
    ['a server that does not say', { updated: 1 }],
  ])('keeps the row queued after %s', async (_name, answer) => {
    bulk.mockResolvedValue(answer);
    const { actions, statuses } = setup();
    await actions.bulkUpdateExpenses(['a'], { categoryId: 'c' }, { awaitServer: true });
    expect(statuses()[0]).toBe('pending');
  });

  it('keeps the row queued when the request failed or the row changed meanwhile', async () => {
    bulk.mockRejectedValueOnce(new TypeError('Network request failed'));
    const failed = setup();
    await expect(failed.actions.bulkUpdateExpenses(['a'], { categoryId: 'c' }, { awaitServer: true })).rejects.toThrow();
    expect(failed.statuses()[0]).toBe('pending');

    const edited = setup();
    bulk.mockImplementationOnce(async () => {
      edited.set((s: any) => ({ expenses: s.expenses.map((e: any) => ({ ...e, updatedAt: new Date(9) })) }));
      return { updated: 1, complete: true };
    });
    await edited.actions.bulkUpdateExpenses(['a'], { categoryId: 'c' }, { awaitServer: true });
    expect(edited.statuses()[0]).toBe('pending');
  });

  it('releases rows ticked as checked', async () => {
    cleared.mockResolvedValue({ updated: 1 });
    const { actions, statuses } = setup();
    await expect(actions.markCleared(['a'])).resolves.toBe(true);
    expect(statuses()[0]).toBe('synced');
  });
});
