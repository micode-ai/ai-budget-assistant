import type { Expense } from '@budget/shared-types';
import { splitReceiptHint, splitStateFromGetSplit, receiptSplitEligible } from '../splitReceiptHint';

const receiptExpense = {
  id: 'exp-1',
  accountId: 'A',
  amount: 120,
  currencyCode: 'PLN',
  source: 'ocr',
  isSplitReceivable: false,
} as unknown as Expense;

describe('H13 split receipt', () => {
  it('H13 needs a shared or trip account, four live items, no split and a plain account', () => {
    const ok = { expense: receiptExpense, accountType: 'shared', liveItemCount: 4, encryptionTier: 0, splitState: 'none' } as const;
    expect(splitReceiptHint(ok)?.subject).toBe(receiptExpense.id);
    expect(splitReceiptHint(ok)).toEqual({ id: 'splitReceipt', slot: 'expenseDetail', subject: 'exp-1', write: true });
    expect(splitReceiptHint({ ...ok, accountType: 'trip' })?.subject).toBe('exp-1');
    expect(splitReceiptHint({ ...ok, liveItemCount: 3 })).toBeNull();
    expect(splitReceiptHint({ ...ok, accountType: 'personal' })).toBeNull();
    expect(splitReceiptHint({ ...ok, accountType: undefined })).toBeNull();
    expect(splitReceiptHint({ ...ok, splitState: 'unknown' })).toBeNull();
    expect(splitReceiptHint({ ...ok, splitState: 'exists' })).toBeNull();
    expect(splitReceiptHint({ ...ok, encryptionTier: 1 })).toBeNull();
    expect(splitReceiptHint({ ...ok, encryptionTier: null })).toBeNull();
    expect(splitReceiptHint({ ...ok, liveItemCount: null })).toBeNull();
  });

  it('needs a receipt, and never offers a split receivable or a group share row', () => {
    const ok = { accountType: 'shared', liveItemCount: 5, encryptionTier: 0, splitState: 'none' } as const;
    const manual = { ...receiptExpense, source: 'manual' } as Expense;
    expect(splitReceiptHint({ ...ok, expense: manual })).toBeNull();
    expect(splitReceiptHint({ ...ok, expense: { ...manual, receiptUrl: 'https://x/r.jpg' } as Expense })?.subject).toBe('exp-1');
    expect(splitReceiptHint({ ...ok, expense: manual, hasReceiptImage: true })?.subject).toBe('exp-1');
    expect(splitReceiptHint({ ...ok, expense: { ...receiptExpense, isSplitReceivable: true } as Expense })).toBeNull();
    expect(splitReceiptHint({ ...ok, expense: { ...receiptExpense, source: 'group' } as Expense })).toBeNull();
  });

  it('the split read is issued only once every other condition holds', () => {
    const base = { expense: receiptExpense, accountType: 'shared', liveItemCount: 4, encryptionTier: 0 } as const;
    expect(receiptSplitEligible(base)).toBe(true);
    expect(receiptSplitEligible({ ...base, encryptionTier: null })).toBe(false);
    expect(receiptSplitEligible({ ...base, liveItemCount: 2 })).toBe(false);
  });

  it('only the no-split 404 means none; an unknown expense or any other error is unknown', async () => {
    const http = (status: number, message: string) => Object.assign(new Error(message), { status });
    await expect(splitStateFromGetSplit(async () => ({}))).resolves.toBe('exists');
    await expect(
      splitStateFromGetSplit(async () => {
        throw http(404, 'No split exists for this expense');
      }),
    ).resolves.toBe('none');
    // The expense has not reached the server yet (a fresh scan): the same 404 status, another meaning.
    await expect(
      splitStateFromGetSplit(async () => {
        throw http(404, 'Expense not found');
      }),
    ).resolves.toBe('unknown');
    await expect(
      splitStateFromGetSplit(async () => {
        throw http(500, 'Internal Server Error');
      }),
    ).resolves.toBe('unknown');
    await expect(
      splitStateFromGetSplit(async () => {
        throw new TypeError('Failed to fetch');
      }),
    ).resolves.toBe('unknown');
  });
});
