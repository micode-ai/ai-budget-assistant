"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const deal_detector_1 = require("./deal-detector");
const d = (s) => new Date(s);
const NOW = d('2026-07-08');
function r(name, merchant, price, date, currency = 'PLN') {
    return { resolvedName: name, merchant, unitPrice: price, date: d(date), currency };
}
describe('detectDeals', () => {
    it('flags a store whose recent price is >=15% below the 90-day average', () => {
        const rows = [
            r('Milk', 'Biedronka', 5.0, '2026-05-01'), r('Milk', 'Biedronka', 5.0, '2026-06-01'),
            r('Milk', 'Lidl', 5.0, '2026-06-10'), r('Milk', 'Lidl', 4.0, '2026-07-05'),
        ];
        const deals = (0, deal_detector_1.detectDeals)(rows, NOW);
        const milk = deals.find((x) => x.canonicalName === 'Milk' && x.merchant === 'Lidl');
        expect(milk).toBeDefined();
        expect(milk.dropPct).toBeGreaterThanOrEqual(15);
        expect(milk.price).toBe(4.0);
    });
    it('does not flag a small (<15%) drop', () => {
        const rows = [
            r('Bread', 'Lidl', 4.0, '2026-05-01'), r('Bread', 'Lidl', 4.0, '2026-06-01'),
            r('Bread', 'Lidl', 3.8, '2026-07-05'),
        ];
        expect((0, deal_detector_1.detectDeals)(rows, NOW)).toEqual([]);
    });
    it('ignores products with fewer than 3 price points', () => {
        const rows = [r('Rare', 'Lidl', 10, '2026-06-01'), r('Rare', 'Lidl', 4, '2026-07-05')];
        expect((0, deal_detector_1.detectDeals)(rows, NOW)).toEqual([]);
    });
    it('ignores an old low price outside the recent window', () => {
        const rows = [
            r('Eggs', 'Lidl', 10, '2026-04-15'), r('Eggs', 'Lidl', 10, '2026-05-15'),
            r('Eggs', 'Lidl', 6, '2026-05-09'),
        ];
        expect((0, deal_detector_1.detectDeals)(rows, NOW)).toEqual([]);
    });
    it('sorts by drop percentage descending', () => {
        const rows = [
            r('A', 'S1', 10, '2026-05-01'), r('A', 'S1', 10, '2026-06-01'), r('A', 'S1', 6, '2026-07-05'),
            r('B', 'S2', 10, '2026-05-01'), r('B', 'S2', 10, '2026-06-01'), r('B', 'S2', 4, '2026-07-05'),
        ];
        const deals = (0, deal_detector_1.detectDeals)(rows, NOW);
        expect(deals).toHaveLength(2);
        expect(deals[0].canonicalName).toBe('B');
        expect(deals[1].canonicalName).toBe('A');
        expect(deals[0].dropPct).toBeGreaterThan(deals[1].dropPct);
    });
    it('uses the latest recent price per store, not an older recent low', () => {
        const rows = [
            r('Milk', 'Lidl', 5, '2026-05-01'), r('Milk', 'Lidl', 5, '2026-06-01'),
            r('Milk', 'Lidl', 3, '2026-06-28'), r('Milk', 'Lidl', 5, '2026-07-06'),
        ];
        expect((0, deal_detector_1.detectDeals)(rows, NOW)).toEqual([]);
    });
    it('restricts to the majority currency of a product', () => {
        const rows = [
            r('Milk', 'Lidl', 5, '2026-05-01', 'PLN'), r('Milk', 'Lidl', 5, '2026-06-01', 'PLN'),
            r('Milk', 'Lidl', 3.5, '2026-07-05', 'PLN'),
            r('Milk', 'Revolut', 1, '2026-07-05', 'EUR'),
        ];
        const deals = (0, deal_detector_1.detectDeals)(rows, NOW);
        expect(deals).toHaveLength(1);
        expect(deals[0].merchant).toBe('Lidl');
        expect(deals[0].currency).toBe('PLN');
        expect(deals.find((x) => x.merchant === 'Revolut')).toBeUndefined();
    });
});
//# sourceMappingURL=deal-detector.spec.js.map