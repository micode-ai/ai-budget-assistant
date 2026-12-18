import { itemNetPrice, lineDiscountOf, matchScannedLineDiscounts, receiptAfterLineEdit, receiptDiscountWithLines, summarizeItemDiscounts } from '../itemDiscount';

describe('lineDiscountOf / itemNetPrice (ABA-986)', () => {
  it('reads no discount as null and the shelf price as paid', () => {
    expect(lineDiscountOf({ totalPrice: 5 })).toBeNull();
    expect(lineDiscountOf({ totalPrice: 5, lineDiscount: 0 })).toBeNull();
    expect(itemNetPrice({ totalPrice: 5, lineDiscount: null })).toBe(5);
  });

  it('takes the discount off and clamps it to the line', () => {
    expect(itemNetPrice({ totalPrice: 20.98, lineDiscount: 5.27 })).toBe(15.71);
    expect(lineDiscountOf({ totalPrice: 2, lineDiscount: 3 })).toBe(2);
    expect(itemNetPrice({ totalPrice: 2, lineDiscount: 3 })).toBe(0);
    expect(lineDiscountOf({ totalPrice: '4.00', lineDiscount: '1.10' })).toBe(1.1);
  });
});

describe('summarizeItemDiscounts', () => {
  it('is null for a receipt with no discount at all', () => {
    expect(summarizeItemDiscounts([{ totalPrice: 10 }], null)).toBeNull();
    expect(summarizeItemDiscounts([{ totalPrice: 10 }], 0)).toBeNull();
  });

  it('splits the receipt discount into line and basket parts', () => {
    const s = summarizeItemDiscounts([{ totalPrice: 100, lineDiscount: 10 }, { totalPrice: 20 }], 15);
    expect(s).toEqual({ gross: 120, lineDiscounts: 10, basketDiscount: 5, totalDiscount: 15 });
  });

  it('never shows a negative basket when the lines exceed the receipt discount', () => {
    const s = summarizeItemDiscounts([{ totalPrice: 100, lineDiscount: 10 }], 4);
    expect(s).toEqual({ gross: 100, lineDiscounts: 10, basketDiscount: 0, totalDiscount: 10 });
  });
});

describe('receiptAfterLineEdit', () => {
  const base = { receiptDiscount: null, otherLineDiscounts: 0 };

  // The ABA-886 cases: a shelf-price edit moves the total by its delta.
  it('moves the total by a price delta', () => {
    expect(receiptAfterLineEdit({ ...base, amount: 141.89, before: null, after: { totalPrice: 1.5 } }).amount).toBe(143.39);
    expect(receiptAfterLineEdit({ ...base, amount: 100, before: { totalPrice: 50 }, after: { totalPrice: 45 } }).amount).toBe(95);
    expect(receiptAfterLineEdit({ ...base, amount: 143.39, before: { totalPrice: 1.5 }, after: null }).amount).toBe(141.89);
    expect(receiptAfterLineEdit({ ...base, amount: 0.1, before: null, after: { totalPrice: 0.2 } }).amount).toBe(0.3);
    expect(receiptAfterLineEdit({ ...base, amount: 5, before: { totalPrice: 10 }, after: null }).amount).toBe(0);
  });

  it('moves a discount the receipt already holds onto a line without touching the total', () => {
    const r = receiptAfterLineEdit({
      amount: 95,
      receiptDiscount: 5,
      before: { totalPrice: 20 },
      after: { totalPrice: 20, lineDiscount: 2 },
      otherLineDiscounts: 1,
    });
    expect(r).toEqual({ amount: 95, receiptDiscount: 5 });
  });

  it('treats only the excess over the receipt discount as new money off', () => {
    const r = receiptAfterLineEdit({
      amount: 95,
      receiptDiscount: 5,
      before: { totalPrice: 20 },
      after: { totalPrice: 20, lineDiscount: 7 },
      otherLineDiscounts: 1,
    });
    expect(r).toEqual({ amount: 92, receiptDiscount: 8 });
  });

  it('deleting a discounted line keeps the receipt discount and takes the shelf price off', () => {
    const r = receiptAfterLineEdit({
      amount: 95,
      receiptDiscount: 5,
      before: { totalPrice: 20, lineDiscount: 5 },
      after: null,
      otherLineDiscounts: 0,
    });
    expect(r).toEqual({ amount: 75, receiptDiscount: 5 });
  });
});

describe('receiptDiscountWithLines', () => {
  it('keeps the receipt discount when it covers the lines, raises it when not', () => {
    expect(receiptDiscountWithLines(5, [{ totalPrice: 10, lineDiscount: 2 }])).toBe(5);
    expect(receiptDiscountWithLines(null, [{ totalPrice: 10, lineDiscount: 2 }])).toBe(2);
    expect(receiptDiscountWithLines(undefined, [{ totalPrice: 10 }])).toBeNull();
  });
});

describe('matchScannedLineDiscounts', () => {
  const existing = [
    { id: 'a', description: 'Mleko', totalPrice: 4.99, sortOrder: 0 },
    { id: 'b', description: 'Jaja', totalPrice: 20.98, sortOrder: 1 },
    { id: 'c', description: 'Woda', totalPrice: 2, sortOrder: 2 },
    { id: 'd', description: 'Woda gaz', totalPrice: 2, sortOrder: 3 },
  ];

  it('pairs by shelf price and writes only the discount', () => {
    const r = matchScannedLineDiscounts(existing, [
      { description: 'Mleko', totalPrice: 4.99 },
      { description: 'Jaja Ściółkowe', totalPrice: 20.98, lineDiscount: 5.27 },
    ]);
    expect(r).toEqual({ updates: [{ itemId: 'b', lineDiscount: 5.27 }], unmatched: 0 });
  });

  it('prefers the same description, then the same position, among equal prices', () => {
    const byName = matchScannedLineDiscounts(existing, [{ description: 'woda gaz', totalPrice: 2, lineDiscount: 0.5 }]);
    expect(byName.updates).toEqual([{ itemId: 'd', lineDiscount: 0.5 }]);
    const byPos = matchScannedLineDiscounts(existing, [
      { description: 'x', totalPrice: 4.99 },
      { description: 'y', totalPrice: 20.98 },
      { description: 'z', totalPrice: 2 },
      { description: 'Water', totalPrice: 2, lineDiscount: 0.5 },
    ]);
    expect(byPos.updates).toEqual([{ itemId: 'd', lineDiscount: 0.5 }]);
  });

  it('skips a discount it cannot place, and a line that already has one', () => {
    const r = matchScannedLineDiscounts(
      [{ id: 'a', description: 'Kawa', totalPrice: 30, lineDiscount: 3 }],
      [
        { description: 'Kawa', totalPrice: 30, lineDiscount: 5 },
        { description: 'Ser', totalPrice: 9, lineDiscount: 1 },
      ],
    );
    expect(r).toEqual({ updates: [], unmatched: 2 });
  });
});
