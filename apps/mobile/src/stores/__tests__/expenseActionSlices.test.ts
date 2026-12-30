/**
 * The action modules of `useExpenseStore`, run against a plain state object: no store, so no
 * subscriptions and none of the create/sync machinery. Covers the offline branches, where a
 * missed step loses the user's edit.
 */
jest.mock('../../db/expenseRepository', () => ({
  updateExpenseInDb: jest.fn(() => Promise.resolve()),
  softDeleteExpenseInDb: jest.fn(() => Promise.resolve()),
  softDeleteExpenseByServerId: jest.fn(() => Promise.resolve()),
  markExpenseDeleteSynced: jest.fn(() => Promise.resolve()),
  moveExpenseAccountInDb: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../db/expenseItemRepository', () => ({
  softDeleteExpenseItemInDb: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../db/projectRepository', () => ({}));
jest.mock('../../db/tripExpenseShareRepository', () => ({}));
jest.mock('../../services/api', () => ({
  api: { updateExpense: jest.fn(), deleteExpense: jest.fn(), deleteExpenseItem: jest.fn(), moveExpense: jest.fn() },
}));
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ canEdit: () => true }) },
}));
const mockTagOrder: string[] = [];
jest.mock('../expenseTags', () => ({
  saveExpenseTags: jest.fn(async () => void mockTagOrder.push('stored')),
  settleRemovedTags: jest.fn(async () => {}),
}));
jest.mock('../entityQueue', () => ({ drainEntityQueue: jest.fn(async () => void mockTagOrder.push('new tags sent')) }));
jest.mock('../childStore', () => ({ useChildStore: { getState: () => ({}) } }));

import type { Expense, ExpenseItem } from '@budget/shared-types';
import { markExpenseDeleteSynced, softDeleteExpenseInDb, updateExpenseInDb, moveExpenseAccountInDb } from '../../db/expenseRepository';
import { api } from '../../services/api';
import { saveExpenseTags, settleRemovedTags } from '../expenseTags';
import { createExpenseCrudActions } from '../expenseCrudActions';
import { createExpenseItemActions } from '../expenseItemActions';
import type { ExpenseGet, ExpenseSet, ExpenseState } from '../expenseStore.types';

const flush = () => new Promise((resolve) => setImmediate(resolve));

const row = { id: 'e1', amount: 30, discountAmount: 0, syncStatus: 'synced', updatedAt: new Date(0) } as unknown as Expense;
const line = { id: 'i1', expenseId: 'e1', totalPrice: 10, isDeleted: false } as unknown as ExpenseItem;

function fakeStore(initial: Partial<ExpenseState>) {
  let state = initial as ExpenseState;
  const set = ((update: Partial<ExpenseState> | ((s: ExpenseState) => Partial<ExpenseState>)) => {
    state = { ...state, ...(typeof update === 'function' ? update(state) : update) };
  }) as ExpenseSet;
  const get: ExpenseGet = () => state;
  return { set, get };
}

beforeEach(() => jest.clearAllMocks());

describe('expenseCrudActions', () => {
  it('saves edited tags in the same request, after a tag made a moment ago has been sent', async () => {
    (api.updateExpense as jest.Mock).mockImplementation(async () => void mockTagOrder.push('expense sent'));
    const { set, get } = fakeStore({ expenses: [{ ...row, tagIds: ['a'] }] });

    await expect(createExpenseCrudActions(set, get).updateExpense('e1', { tagIds: ['b'] })).resolves.toBe(true);

    expect(mockTagOrder).toEqual(['stored', 'new tags sent', 'expense sent']);
    expect(saveExpenseTags).toHaveBeenCalledWith('e1', ['b'], ['a']);
    expect(api.updateExpense).toHaveBeenCalledWith('e1', { tagIds: ['b'] });
    expect(settleRemovedTags).toHaveBeenCalledWith('e1');
    expect(get().expenses[0]).toMatchObject({ tagIds: ['b'], syncStatus: 'synced' });
  });

  it('keeps a delete pending when the server cannot be reached', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (api.deleteExpense as jest.Mock).mockRejectedValue(new Error('offline'));
    const { set, get } = fakeStore({ expenses: [row] });

    createExpenseCrudActions(set, get).deleteExpense('e1');
    await flush();

    expect(get().expenses).toEqual([]);
    expect(softDeleteExpenseInDb).toHaveBeenCalledWith('e1', expect.any(Date));
    expect(markExpenseDeleteSynced).not.toHaveBeenCalled();
  });

  it('puts the row back when a move fails', async () => {
    (api.moveExpense as jest.Mock).mockRejectedValue(new Error('offline'));
    const { set, get } = fakeStore({ expenses: [row] });

    await expect(createExpenseCrudActions(set, get).moveExpense('e1', 'other')).rejects.toThrow('offline');

    expect(get().expenses).toEqual([row]);
    expect(moveExpenseAccountInDb).not.toHaveBeenCalled();
  });
});

describe('expenseItemActions', () => {
  it('queues the moved total for the expense sync when the line delete is not pushed', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (api.deleteExpenseItem as jest.Mock).mockRejectedValue(new Error('offline'));
    const { set, get } = fakeStore({ expenses: [row], expenseItems: { e1: [line] } });

    createExpenseItemActions(set, get).deleteExpenseItem('e1', 'i1', { adjustAmount: true });
    await flush();

    expect(get().expenses[0]).toMatchObject({ amount: 20, syncStatus: 'pending' });
    expect(get().expenseItems.e1).toEqual([]);
    expect(updateExpenseInDb).toHaveBeenLastCalledWith('e1', {}, expect.any(Date), 'pending');
  });
});
