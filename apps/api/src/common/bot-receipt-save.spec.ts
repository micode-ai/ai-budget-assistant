import { createReceiptExpense, recordReceiptUndoable, type SavableReceipt } from './bot-receipt-save';

const base: SavableReceipt = {
  userId: 'u1',
  accountId: 'a1',
  amount: 10,
  currencyCode: 'PLN',
  description: 'Shop',
  categoryId: null,
  date: '2026-01-02',
  discountAmount: null,
  depositAmount: null,
  merchant: undefined,
  items: [{ description: 'Milk', totalPrice: 10 }],
  receiptMimeType: 'image/jpeg',
  mergeCandidate: { id: 'e9', what: 'x' },
};

describe('bot-receipt-save', () => {
  const make = () => {
    const create = jest.fn().mockResolvedValue({ expense: { id: 'e1' } });
    return { create, deps: { categoriesService: { create: jest.fn() } as any, expensesService: { create } as any } };
  };

  it('saves the original upload for a single-photo receipt, parts beyond the first otherwise', async () => {
    const { create, deps } = make();
    await createReceiptExpense(
      deps,
      { ...base, parts: [{ imageBase64: 'thumb', mimeType: 'image/png' }], originalImage: { imageBase64: 'orig', mimeType: 'application/pdf' } },
    );
    expect(create.mock.calls[0][2]).toMatchObject({ receiptImageBase64: 'orig', receiptMimeType: 'application/pdf', receiptImageParts: undefined });

    create.mockClear();
    await createReceiptExpense(deps, {
      ...base,
      parts: [
        { imageBase64: 'p1', mimeType: 'image/jpeg' },
        { imageBase64: 'p2', mimeType: 'image/jpeg' },
      ],
      originalImage: { imageBase64: 'orig', mimeType: 'image/jpeg' },
    });
    expect(create.mock.calls[0][2]).toMatchObject({ receiptImageBase64: 'p1', receiptImageParts: [{ imageBase64: 'p2', mimeType: 'image/jpeg' }] });
  });

  it('saves a line\'s own discount, clamped to the line, and none for a line without one (ABA-986)', async () => {
    const { create, deps } = make();
    await createReceiptExpense(deps, {
      ...base,
      items: [
        { description: 'Eggs', totalPrice: 20.98, lineDiscount: 5.27 },
        { description: 'Water', totalPrice: 2, lineDiscount: 3 },
        { description: 'Milk', totalPrice: 4 },
      ],
    });
    const items = create.mock.calls[0][2].items;
    expect(items[0].lineDiscount).toBe(5.27);
    expect(items[1].lineDiscount).toBe(2);
    expect(items[2]).not.toHaveProperty('lineDiscount');
  });

  it('folds the candidate only in merge mode and falls back to the legacy image', async () => {
    const { create, deps } = make();
    await createReceiptExpense(deps, { ...base, receiptImageBase64: 'legacy' }, 'merge');
    expect(create.mock.calls[0][2]).toMatchObject({ mergeWithExpenseId: 'e9', receiptImageBase64: 'legacy', date: '2026-01-02T12:00:00.000Z' });
    await createReceiptExpense(deps, base, 'keep');
    expect(create.mock.calls[1][2].mergeWithExpenseId).toBeUndefined();
  });

  it('relinks the conversation only when the recorder opened a new one', async () => {
    const recorder = { recordExternalWrite: jest.fn().mockResolvedValue('c2') };
    const relink = jest.fn().mockResolvedValue(undefined);
    const logger = { warn: jest.fn() } as any;
    const expense = { id: 'e1', amount: 10, currencyCode: 'PLN', description: 'Shop', date: null };
    recordReceiptUndoable(recorder, logger, base, expense, 'c1', relink);
    await new Promise((r) => setImmediate(r));
    expect(relink).toHaveBeenCalledWith('c2');
    relink.mockClear();
    recordReceiptUndoable(recorder, logger, base, expense, 'c2', relink);
    await new Promise((r) => setImmediate(r));
    expect(relink).not.toHaveBeenCalled();
  });
});
