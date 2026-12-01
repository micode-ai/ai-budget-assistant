"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_discount_1 = require("./receipt-discount");
describe('receipt-discount util', () => {
    describe('isDiscountLine', () => {
        it('flags a negative line with a discount label', () => {
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'OPUST PIWO HEINEKEN 0,5l-A', totalPrice: -8 })).toBe(true);
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'Mielone Z Łop 500g Rabat', totalPrice: -5.5 })).toBe(true);
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'Lidl Plus kupon', totalPrice: -6.87 })).toBe(true);
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'Rabat', totalPrice: -7.5 })).toBe(true);
        });
        it('does NOT flag a positive product even if its name contains a label-like stem', () => {
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'Bonduelle Kukurydza', totalPrice: 4.99 })).toBe(false);
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'Rabatte Zupa', totalPrice: 3.2 })).toBe(false);
        });
        it('does NOT flag a negative line without a discount label (e.g. a deposit return)', () => {
            expect((0, receipt_discount_1.isDiscountLine)({ description: 'Kaucja zwrot butelki', totalPrice: -0.5 })).toBe(false);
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
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(items, null);
            expect(r.items.map((i) => i.description)).toEqual(['PIWO HEINEKEN 0,5B', 'Mleko Łaciate']);
            expect(r.removedCount).toBe(2);
        });
        it('derives the discount from the pulled lines when the model set none', () => {
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(items, null);
            expect(r.discount).toBe(14.87);
        });
        it('keeps the existing discount when it already covers the lines (no double count)', () => {
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(items, 14.87);
            expect(r.discount).toBe(14.87);
        });
        it('uses the larger value when the existing discount is smaller than the lines', () => {
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(items, 8);
            expect(r.discount).toBe(14.87);
        });
        it('prefers sum of per-line discounts over model discount when model missed some', () => {
            const itemsWithRabat = [
                { description: 'Heineken piwo but.', totalPrice: 28.74 },
                { description: 'Gościszewo piwo', totalPrice: 13.98 },
                { description: 'Podudz. z kurcz.XXL', totalPrice: 13.25 },
                { description: 'Polędwiczki w maryn.', totalPrice: 15.99 },
                { description: 'Bagietka duża', totalPrice: 2.92 },
                { description: 'Orzeszki ziemne 500g', totalPrice: 8.98 },
                { description: 'Vifon Zupa błyskaw.2', totalPrice: 4.18 },
                { description: 'Lidl Plus kupon', totalPrice: -14.52 },
                { description: 'Lidl Plus kupon', totalPrice: -7.06 },
                { description: 'Lidl Plus kupon', totalPrice: -8.16 },
                { description: 'RABAT 50%', totalPrice: -8.00 },
            ];
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(itemsWithRabat, 29.63);
            expect(r.discount).toBeCloseTo(37.74, 5);
        });
        it('leaves items and discount untouched when there are no discount lines', () => {
            const clean = [
                { description: 'PIWO HEINEKEN', totalPrice: 49.9 },
                { description: 'Mleko', totalPrice: 4.99 },
            ];
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(clean, 5);
            expect(r.items).toHaveLength(2);
            expect(r.discount).toBe(5);
            expect(r.removedCount).toBe(0);
        });
        it('never mutates the paid total — it only returns items + discount', () => {
            const r = (0, receipt_discount_1.extractReceiptDiscounts)(items, null);
            expect(r.items.map((i) => i.totalPrice)).toEqual([49.9, 4.99]);
        });
    });
});
//# sourceMappingURL=receipt-discount.spec.js.map