jest.mock('@/services/api', () => ({
  api: { convertToTransfer: jest.fn(), undoTransferConversion: jest.fn() },
}));
jest.mock('@/db/expenseRepository', () => ({ setConvertedExpenseDeleted: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/db/incomeRepository', () => ({ setConvertedIncomeDeleted: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/db/accountTransferRepository', () => ({ softDeleteTransfer: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/stores/expenseStore', () => ({ useExpenseStore: { setState: jest.fn() } }));
jest.mock('@/stores/incomeStore', () => ({ useIncomeStore: { setState: jest.fn() } }));
jest.mock('@/stores/walletStore', () => ({
  useWalletStore: { setState: jest.fn(), getState: () => ({ loadWallet: jest.fn() }) },
}));
jest.mock('@/stores/accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: 'main' }) },
}));
jest.mock('@/features/groups/groupBudgetMirror', () => ({
  canMoveExpenseRow: (e: { source?: string }) => e.source !== 'group',
}));
jest.mock('@/features/expenses/privateExpense', () => ({ isHiddenExpense: () => false }));

import { api } from '@/services/api';
import { setConvertedExpenseDeleted } from '@/db/expenseRepository';
import { setConvertedIncomeDeleted } from '@/db/incomeRepository';
import { canConvertToTransfer, convertTargets, convertToTransfer } from '../convertToTransfer';

const expense = (over: object = {}) => ({ kind: 'expense' as const, row: { id: 'e1', ...over } as never });

describe('convert to transfer', () => {
  it('is not offered for debt, planned, recurring, split, group or encrypted rows', () => {
    expect(canConvertToTransfer(expense(), 'u1')).toBe(true);
    for (const over of [
      { isDebt: true }, { isPlanned: true }, { isRecurring: true },
      { isSplitReceivable: true }, { source: 'group' }, { encryptedPayload: 'x' },
    ]) {
      expect(canConvertToTransfer(expense(over), 'u1')).toBe(false);
    }
  });

  it('offers only other accounts the user can write to', () => {
    const accounts = [
      { id: 'main', myRole: 'owner' }, { id: 'a', myRole: 'viewer' },
      { id: 'b', myRole: 'editor' }, { id: 'c', myRole: 'owner', archivedAt: new Date() },
    ];
    expect(convertTargets(accounts, 'main').map((a) => a.id)).toEqual(['b']);
  });

  it('hides the rows after the server converts them, and undo brings them back', async () => {
    (api.convertToTransfer as jest.Mock).mockResolvedValue({ id: 't1' });
    const undo = await convertToTransfer(expense(), { localId: 'l1', otherAccountId: 'savings', counterpartId: 'i1' });

    expect(setConvertedExpenseDeleted).toHaveBeenCalledWith('e1', true);
    expect(setConvertedIncomeDeleted).toHaveBeenCalledWith('i1', true);

    await undo();
    expect(api.undoTransferConversion).toHaveBeenCalledWith('t1');
    expect(setConvertedExpenseDeleted).toHaveBeenCalledWith('e1', false);
    expect(setConvertedIncomeDeleted).toHaveBeenCalledWith('i1', false);
  });
});
