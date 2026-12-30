/** What the retry of a never-acknowledged create carries: split, shares, tags, receipt, lines. */
import { Platform } from 'react-native';
import type { Expense, ExpenseItem } from '@budget/shared-types';
import { rescaleSplits, resentLinks, unackedCreateFields } from '../expenseResend';
import { clearUnsentCreates, keepUnsentCreate } from '../unsentCreates';
import { getSplitsForExpense } from '@/db/splitRepository';
import { getSharesForExpense } from '@/db/tripExpenseShareRepository';

jest.mock('@/db/expenseRepository', () => ({ getReceiptImageFromDb: jest.fn().mockResolvedValue(null) }));
jest.mock('@/db/expenseItemRepository', () => ({ loadItemsByExpenseId: jest.fn().mockResolvedValue([]) }));
jest.mock('@/db/receiptPartsRepository', () => ({ readReceiptPartsStrict: jest.fn().mockResolvedValue([]) }));
jest.mock('@/db/splitRepository', () => ({ getSplitsForExpense: jest.fn().mockResolvedValue([]) }));
jest.mock('@/db/tripExpenseShareRepository', () => ({ getSharesForExpense: jest.fn().mockResolvedValue([]) }));
jest.mock('@/db/tagRepository', () => ({ getTagsForExpense: jest.fn().mockResolvedValue([]) }));
jest.mock('@/db/projectRepository', () => ({ getProjectIdForExpense: jest.fn().mockResolvedValue(null) }));
jest.mock('@/services/encryptionHelper', () => ({ canEncryptFor: () => false }));
jest.mock('../categoryStore', () => ({
  useCategoryStore: { getState: () => ({ getCategoryById: (id: string) => (id === 'c1' ? { id, name: 'Food' } : undefined) }) },
}));

const row = (over: Partial<Expense> = {}) => ({ id: 'e1', amount: 100, ...over }) as Expense;
const split = (categoryId: string, amount: number) => ({ categoryId, amount, percentage: amount });
const realOS = Platform.OS;
const setOS = (os: string) => { (Platform as { OS: string }).OS = os; };

beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => { setOS(realOS); clearUnsentCreates(); jest.restoreAllMocks(); });

describe('native', () => {
  it('resends the split and the shares from SQLite', async () => {
    (getSplitsForExpense as jest.Mock).mockResolvedValueOnce([split('c1', 60), split('c2', 40)]);
    (getSharesForExpense as jest.Mock).mockResolvedValueOnce([
      { userId: 'u1', shareType: 'exact', shareAmount: 70 },
      { userId: 'u2', shareType: 'exact', shareAmount: 30 },
    ]);
    const body = await unackedCreateFields(row(), undefined, 100);
    expect(body).toMatchObject({
      splits: [{ categoryId: 'Food', amount: 60 }, { categoryId: 'c2', amount: 40 }],
      splitType: 'exact',
      shares: [{ userId: 'u1', value: 70 }, { userId: 'u2', value: 30 }],
    });
  });

  it('leaves out exact shares the server would refuse, so the row is not held back', async () => {
    (getSharesForExpense as jest.Mock).mockResolvedValueOnce([{ userId: 'u1', shareType: 'exact', shareAmount: 70 }]);
    expect(await unackedCreateFields(row(), undefined, 100)).not.toHaveProperty('shares');
  });

  it('sends nothing for a row the server has', async () => {
    expect(await unackedCreateFields(row({ serverId: 's1' }), undefined, 100)).toEqual({});
  });
});

describe('web', () => {
  it('resends everything the failed create carried', async () => {
    setOS('web');
    keepUnsentCreate('e1', {
      tagIds: ['t1'], splits: [split('c1', 100)], shares: [{ userId: 'u1', value: 1 }], splitType: 'equal',
      receipt: { receiptImageBase64: 'AAAA', receiptMimeType: 'image/jpeg' } as never, mergeWithExpenseId: 'bank-1',
    });
    const item = { description: 'Milk', totalPrice: 6, sortOrder: 0, isDeleted: false } as ExpenseItem;
    expect(await unackedCreateFields(row(), [item], 100)).toMatchObject({
      receiptImageBase64: 'AAAA', mergeWithExpenseId: 'bank-1', splitType: 'equal',
      items: [{ description: 'Milk', totalPrice: 6 }], splits: [{ categoryId: 'Food', amount: 100 }],
    });
    expect(await resentLinks(row({ projectId: 'p1' }))).toEqual({ tagIds: ['t1'], projectId: 'p1' });
  });
});

it('makes the split follow an amount edited before the create landed', () => {
  expect(rescaleSplits([split('a', 1), split('b', 1), split('c', 1)], 10).map((s) => s.amount)).toEqual([3.33, 3.33, 3.34]);
});
