import { isDiscountLine, extractReceiptDiscounts, normalizeLineDiscounts, reconcileLineDiscounts, sumLineDiscounts, type DiscountLineItem } from './receipt-discount';

describe('receipt-discount util', () => {
  describe('isDiscountLine', () => {
    it('flags a negative line with a discount label', () => {
      expect(isDiscountLine({ description: 'OPUST PIWO HEINEKEN 0,5l-A', totalPrice: -8 })).toBe(true);
      expect(isDiscountLine({ description: 'Mielone Z Łop 500g Rabat', totalPrice: -5.5 })).toBe(true);
      expect(isDiscountLine({ description: 'Lidl Plus kupon', totalPrice: -6.87 })).toBe(true);
      expect(isDiscountLine({ description: 'Rabat', totalPrice: -7.5 })).toBe(true);
    });

    it('does NOT flag a positive product even if its name contains a label-like stem', () => {
      // positive price → never a discount line, regardless of text
      expect(isDiscountLine({ description: 'Bonduelle Kukurydza', totalPrice: 4.99 })).toBe(false);
      expect(isDiscountLine({ description: 'Rabatte Zupa', totalPrice: 3.2 })).toBe(false);
    });

    it('does NOT flag a negative line without a discount label (e.g. a deposit return)', () => {
      expect(isDiscountLine({ description: 'Kaucja zwrot butelki', totalPrice: -0.5 })).toBe(false);
    });
  });

  describe('extractReceiptDiscounts', () => {
    const items = [
      { description: 'PIWO HEINEKEN 0,5B', totalPrice: 49.9 },
      { description: 'OPUST PIWO HEINEKEN 0,5l-A', totalPrice: -8 },
      { description: 'Mleko Łaciate', totalPrice: 4.99 },
      { description: 'Lidl Plus kupon', totalPrice: -6.87 },
    ];

    it('removes discount lines from the item list and keeps only products', () => {
      const r = extractReceiptDiscounts(items, null);
      expect(r.items.map((i) => i.description)).toEqual(['PIWO HEINEKEN 0,5B', 'Mleko Łaciate']);
      expect(r.removedCount).toBe(2);
    });

    it('derives the discount from the pulled lines when the model set none', () => {
      const r = extractReceiptDiscounts(items, null);
      expect(r.discount).toBe(14.87); // 8 + 6.87
    });

    it('keeps the existing discount when it already covers the lines (no double count)', () => {
      const r = extractReceiptDiscounts(items, 14.87);
      expect(r.discount).toBe(14.87);
    });

    it('uses the larger value when the existing discount is smaller than the lines', () => {
      const r = extractReceiptDiscounts(items, 8);
      expect(r.discount).toBe(14.87);
    });

    it('prefers sum of per-line discounts over model discount when model missed some', () => {
      // Simulates Lidl receipt: model returned discount 29.63 (Lidl Plus summary)
      // but there are additional RABAT lines summing to 37.74 total
      const itemsWithRabat = [
        { description: 'Heineken piwo but.', totalPrice: 28.74 },
        { description: 'Gościszewo piwo', totalPrice: 13.98 },
        { description: 'Podudz. z kurcz.XXL', totalPrice: 13.25 },
        { description: 'Polędwiczki w maryn.', totalPrice: 15.99 },
        { description: 'Bagietka duża', totalPrice: 2.92 },
        { description: 'Orzeszki ziemne 500g', totalPrice: 8.98 },
        { description: 'Vifon Zupa błyskaw.2', totalPrice: 4.18 },
        // Lidl Plus kupon lines (model missed these in discount summary)
        { description: 'Lidl Plus kupon', totalPrice: -14.52 },
        { description: 'Lidl Plus kupon', totalPrice: -7.06 },
        { description: 'Lidl Plus kupon', totalPrice: -8.16 },
        // RABAT 50% line (model missed this entirely)
        { description: 'RABAT 50%', totalPrice: -8.00 },
      ];
      const r = extractReceiptDiscounts(itemsWithRabat, 29.63);
      // fromLines = 14.52 + 7.06 + 8.16 + 8.00 = 37.74 > existingDiscount 29.63
      expect(r.discount).toBeCloseTo(37.74, 5);
    });

    it('leaves items and discount untouched when there are no discount lines', () => {
      const clean = [
        { description: 'PIWO HEINEKEN', totalPrice: 49.9 },
        { description: 'Mleko', totalPrice: 4.99 },
      ];
      const r = extractReceiptDiscounts(clean, 5);
      expect(r.items).toHaveLength(2);
      expect(r.discount).toBe(5);
      expect(r.removedCount).toBe(0);
    });

    it('never mutates the paid total — it only returns items + discount', () => {
      // sanity: the util has no access to `amount`; product prices are unchanged
      const r = extractReceiptDiscounts(items, null);
      expect(r.items.map((i) => i.totalPrice)).toEqual([49.9, 4.99]);
    });
  });
  describe('per-line attachment (ABA-986)', () => {
    it('attaches a discount row to the product printed directly above it', () => {
      const r = extractReceiptDiscounts<DiscountLineItem>(
        [
          { description: 'Mleko Łaciate 3,2% 1L', totalPrice: 4.99 },
          { description: 'Jaja Ściółkowe 10szt', totalPrice: 20.98 },
          { description: 'Rabat', totalPrice: -5.27 },
          { description: 'Chleb', totalPrice: 6.49 },
        ],
        null,
      );
      expect(r.items.map((i) => i.lineDiscount)).toEqual([undefined, 5.27, undefined]);
      expect(r.discount).toBe(5.27);
    });

    it('sums two discount rows under the same product', () => {
      const r = extractReceiptDiscounts<DiscountLineItem>(
        [
          { description: 'Kawa', totalPrice: 30 },
          { description: 'Rabat', totalPrice: -5 },
          { description: 'Lidl Plus rabat', totalPrice: -3 },
        ],
        null,
      );
      expect(r.items[0].lineDiscount).toBe(8);
    });

    it('keeps coupons and summary lines on the basket', () => {
      const r = extractReceiptDiscounts<DiscountLineItem>(
        [
          { description: 'Kawa', totalPrice: 30 },
          { description: 'Lidl Plus kupon', totalPrice: -6 },
          { description: 'RABAT 50%', totalPrice: -2 },
        ],
        null,
      );
      // The rabat follows a coupon, not a product: it cannot be placed.
      expect(r.items[0].lineDiscount).toBeUndefined();
      expect(r.discount).toBe(8);
    });

    it('keeps the model\'s own lineDiscount when it already covers the pulled row', () => {
      const r = extractReceiptDiscounts<DiscountLineItem>(
        [
          { description: 'Kawa', totalPrice: 30, lineDiscount: 5 },
          { description: 'Rabat', totalPrice: -5 },
        ],
        5,
      );
      expect(r.items[0].lineDiscount).toBe(5);
      expect(r.discount).toBe(5);
    });

    it('never attaches more than the line is worth', () => {
      const r = extractReceiptDiscounts<DiscountLineItem>(
        [
          { description: 'Woda', totalPrice: 2 },
          { description: 'Opust', totalPrice: -3 },
        ],
        null,
      );
      expect(r.items[0].lineDiscount).toBe(2);
      expect(r.discount).toBe(3);
    });
  });

  describe('normalizeLineDiscounts', () => {
    it('drops null, zero and NaN and clamps to the line', () => {
      const r = normalizeLineDiscounts([
        { totalPrice: 5, lineDiscount: null },
        { totalPrice: 5, lineDiscount: 0 },
        { totalPrice: 5, lineDiscount: NaN },
        { totalPrice: 5, lineDiscount: 7 },
        { totalPrice: 5, lineDiscount: -1.5 },
      ]);
      expect(r.map((i) => i.lineDiscount)).toEqual([undefined, undefined, undefined, 5, 1.5]);
      expect('lineDiscount' in r[0]).toBe(false);
    });
  });

  describe('reconcileLineDiscounts', () => {
    const items = [
      { totalPrice: 20, lineDiscount: 4 },
      { totalPrice: 10 },
    ];

    it('leaves line discounts within the receipt discount alone', () => {
      const r = reconcileLineDiscounts({ items, discount: 6, total: 24 }, 5);
      expect(r.items).toBe(items);
      expect(r.discount).toBe(6);
    });

    it('raises the receipt discount when the receipt reconciles with the line sum', () => {
      const r = reconcileLineDiscounts({ items, discount: null, total: 26 }, 5);
      expect(r.discount).toBe(4);
      expect(r.items[0].lineDiscount).toBe(4);
    });

    it('drops line discounts the receipt does not support (lines already net)', () => {
      const r = reconcileLineDiscounts({ items, discount: null, total: 30 }, 5);
      expect(r.discount).toBeNull();
      expect(r.items.every((i) => !('lineDiscount' in i))).toBe(true);
    });

    it('sums line discounts in cents', () => {
      expect(sumLineDiscounts([{ lineDiscount: 0.1 }, { lineDiscount: 0.2 }, {}])).toBe(0.3);
    });
  });
});
