import { buildFirstReceiptResult, collapsedItemCount, isFirstReceipt } from '../firstReceipt';

describe('isFirstReceipt', () => {
  it('is once per user, and never for someone who has scanned before', () => {
    expect(isFirstReceipt(false, [])).toBe(true);
    expect(isFirstReceipt(false, [{ source: 'manual' }, { source: 'import' }, {}])).toBe(true);
    expect(isFirstReceipt(false, [{ source: 'manual' }, { source: 'ocr' }])).toBe(false);
    expect(isFirstReceipt(true, [])).toBe(false);
  });
});

it('collapses only a list long enough to be worth it', () => {
  expect([0, 8, 10, 11, 40].map(collapsedItemCount)).toEqual([0, 8, 10, 8, 8]);
});

describe('buildFirstReceiptResult', () => {
  const base = {
    merchant: ' Lidl ',
    date: new Date(2026, 11, 31),
    amount: 30,
    currencyCode: 'PLN',
    discountAmount: undefined,
    items: [{ description: 'Mleko', totalPrice: 30 }],
    scannedItemCount: 1,
    splits: [],
    categoryId: 'food' as string | undefined,
    nameOf: (id: string) => ({ food: 'Jedzenie', home: 'Dom' })[id],
  };

  it('puts the whole amount on the one category when there is no split', () => {
    const r = buildFirstReceiptResult(base);
    expect(r).toMatchObject({ merchant: 'Lidl', discountAmount: null, noItemsRead: false });
    expect(r.categories).toEqual([{ name: 'Jedzenie', amount: 30 }]);
    // A single group is not a split: the expense is saved without one.
    const one = [{ categoryId: 'home', categoryName: 'Dom', amount: 30 }];
    expect(buildFirstReceiptResult({ ...base, splits: one }).categories).toEqual(r.categories);
    expect(buildFirstReceiptResult({ ...base, categoryId: undefined }).categories[0].name).toBe('');
  });

  it('lists split categories largest first and falls back to the split name', () => {
    const splits = [
      { categoryId: 'home', categoryName: 'x', amount: 8 },
      { categoryId: null, categoryName: 'Kaucja', amount: 2 },
      { categoryId: 'food', categoryName: 'y', amount: 20 },
    ];
    expect(buildFirstReceiptResult({ ...base, splits }).categories).toEqual([
      { name: 'Jedzenie', amount: 20 },
      { name: 'Dom', amount: 8 },
      { name: 'Kaucja', amount: 2 },
    ]);
  });

  it('says the products were not read only when the scan read none', () => {
    expect(buildFirstReceiptResult({ ...base, items: [], scannedItemCount: 0 }).noItemsRead).toBe(true);
    expect(buildFirstReceiptResult({ ...base, items: [], scannedItemCount: 3 }).noItemsRead).toBe(false);
  });
});
