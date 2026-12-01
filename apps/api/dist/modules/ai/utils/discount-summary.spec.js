"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discount_summary_1 = require("./discount-summary");
const asIs = (amount) => amount;
const plnOnly = (amount, from) => (from === 'PLN' ? amount : null);
describe('summariseDiscounts', () => {
    it('sums the discounts and counts the receipts they came from', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([
            { date: '2026-08-01', merchant: 'Biedronka', discountAmount: 4.5, currencyCode: 'PLN' },
            { date: '2026-08-14', merchant: 'Lidl', discountAmount: 2, currencyCode: 'PLN' },
        ], asIs);
        expect(summary.total).toBe(6.5);
        expect(summary.receiptCount).toBe(2);
    });
    it('groups by merchant, biggest-savings first', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([
            { date: '2026-08-01', merchant: 'Biedronka', discountAmount: 4.5, currencyCode: 'PLN' },
            { date: '2026-08-09', merchant: 'Lidl', discountAmount: 9, currencyCode: 'PLN' },
            { date: '2026-08-14', merchant: 'Biedronka', discountAmount: 1.5, currencyCode: 'PLN' },
        ], asIs);
        expect(summary.byMerchant).toEqual([
            { merchant: 'Lidl', amount: 9, receiptCount: 1 },
            { merchant: 'Biedronka', amount: 6, receiptCount: 2 },
        ]);
    });
    it('falls back to the description when a receipt carries no merchant', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([{ date: '2026-08-01', merchant: null, description: 'Zakupy', discountAmount: 3, currencyCode: 'PLN' }], asIs);
        expect(summary.byMerchant).toEqual([{ merchant: 'Zakupy', amount: 3, receiptCount: 1 }]);
    });
    it('counts a payee-less receipt in the total but names no merchant for it', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([{ date: '2026-08-01', merchant: null, description: null, discountAmount: 3, currencyCode: 'PLN' }], asIs);
        expect(summary.total).toBe(3);
        expect(summary.byMerchant).toEqual([]);
        expect(summary.recent[0].merchant).toBeNull();
    });
    it('excludes an unconvertible row from the total instead of mixing currencies', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([
            { date: '2026-08-01', merchant: 'Biedronka', discountAmount: 4.5, currencyCode: 'PLN' },
            { date: '2026-08-02', merchant: 'Rewe', discountAmount: 25, currencyCode: 'EUR' },
        ], plnOnly);
        expect(summary.total).toBe(4.5);
        expect(summary.receiptCount).toBe(1);
        expect(summary.unconvertedCount).toBe(1);
        expect(summary.byMerchant.map((m) => m.merchant)).toEqual(['Biedronka']);
    });
    it('keeps every currency in the native per-currency totals, converted or not', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([
            { date: '2026-08-01', merchant: 'Biedronka', discountAmount: 4.5, currencyCode: 'PLN' },
            { date: '2026-08-02', merchant: 'Rewe', discountAmount: 25, currencyCode: 'EUR' },
            { date: '2026-08-03', merchant: 'Rewe', discountAmount: 0.25, currencyCode: 'EUR' },
        ], plnOnly);
        expect(summary.totalsByCurrency).toEqual({ PLN: 4.5, EUR: 25.25 });
    });
    it('rounds the total once, not per row', () => {
        const rows = [1, 2, 3].map((n) => ({
            date: `2026-08-0${n}`,
            merchant: 'Zabka',
            discountAmount: 3.333,
            currencyCode: 'PLN',
        }));
        expect((0, discount_summary_1.summariseDiscounts)(rows, asIs).total).toBe(10);
    });
    it('reads a Prisma Decimal and a Date the way the query returns them', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([{ date: new Date('2026-08-14T00:00:00.000Z'), merchant: 'Lidl', discountAmount: '2.50', currencyCode: 'PLN' }], asIs);
        expect(summary.total).toBe(2.5);
        expect(summary.recent).toEqual([{ date: '2026-08-14', merchant: 'Lidl', amount: 2.5 }]);
    });
    it('lists the newest receipts first regardless of the order it was given', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([
            { date: '2026-08-01', merchant: 'Biedronka', discountAmount: 1, currencyCode: 'PLN' },
            { date: '2026-08-20', merchant: 'Lidl', discountAmount: 2, currencyCode: 'PLN' },
        ], asIs);
        expect(summary.recent.map((r) => r.date)).toEqual(['2026-08-20', '2026-08-01']);
    });
    it('caps the merchant and receipt lists', () => {
        const rows = Array.from({ length: 12 }, (_, i) => ({
            date: `2026-08-${String(i + 1).padStart(2, '0')}`,
            merchant: `Shop ${i}`,
            discountAmount: i + 1,
            currencyCode: 'PLN',
        }));
        const summary = (0, discount_summary_1.summariseDiscounts)(rows, asIs);
        expect(summary.byMerchant).toHaveLength(discount_summary_1.DISCOUNT_TOP_MERCHANTS);
        expect(summary.recent).toHaveLength(discount_summary_1.DISCOUNT_RECENT_RECEIPTS);
        expect(summary.total).toBe(78);
        expect(summary.receiptCount).toBe(12);
    });
    it('returns a zero summary rather than NaN when there are no discounts', () => {
        const summary = (0, discount_summary_1.summariseDiscounts)([], asIs);
        expect(summary).toEqual({
            total: 0,
            receiptCount: 0,
            totalsByCurrency: {},
            byMerchant: [],
            recent: [],
            unconvertedCount: 0,
        });
    });
});
//# sourceMappingURL=discount-summary.spec.js.map