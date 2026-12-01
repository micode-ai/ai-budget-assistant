import { buildRepeatExpenseData, canRepeatExpense } from '../repeatExpense';

const base: any = {
  id: 'a', userId: 'u', amount: 4.5, currencyCode: 'PLN', description: 'Coffee', merchant: 'Cafe',
  categoryId: 'c1', date: new Date('2026-01-01'), isRecurring: true, recurringId: 'r', source: 'ocr',
  externalRef: 'x', notes: 'n', discountAmount: 1, depositAmount: 1, worthIt: true,
  items: [{}], splits: [{}], location: { lat: 1, lng: 2 }, isDebt: false, isDeleted: false,
};

describe('buildRepeatExpenseData', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  it('copies the habit fields and dates the row today', () => {
    const d = buildRepeatExpenseData(base, ['t1', 't1', 't2'], now);
    expect(d).toMatchObject({ amount: 4.5, currencyCode: 'PLN', description: 'Coffee', merchant: 'Cafe', categoryId: 'c1', tagIds: ['t1', 't2'], date: now });
  });
  it('does not copy receipt, items, splits, series, location or links', () => {
    const d: any = buildRepeatExpenseData(base, [], now);
    for (const k of ['items', 'splits', 'recurringId', 'externalRef', 'notes', 'discountAmount', 'depositAmount', 'worthIt', 'location', 'receiptImageBase64'])
      expect(d[k]).toBeUndefined();
    expect(d.isRecurring).toBe(false);
    expect(d.source).toBe('manual');
  });
});

describe('canRepeatExpense', () => {
  it('rejects deleted, planned, split-receivable and debt rows', () => {
    expect(canRepeatExpense({ isDeleted: false } as any)).toBe(true);
    for (const k of ['isDeleted', 'isPlanned', 'isSplitReceivable', 'isDebt']) expect(canRepeatExpense({ [k]: true } as any)).toBe(false);
  });
});
