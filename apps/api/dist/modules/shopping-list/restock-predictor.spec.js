"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const restock_predictor_1 = require("./restock-predictor");
const d = (s) => new Date(s);
const NOW = d('2026-07-08');
describe('predictRestock', () => {
    it('flags a product overdue past its median gap', () => {
        const map = new Map([
            ['Milk', [d('2026-06-07'), d('2026-06-14'), d('2026-06-21'), d('2026-06-28')]],
        ]);
        const res = (0, restock_predictor_1.predictRestock)(map, NOW);
        expect(res).toHaveLength(1);
        expect(res[0].canonicalName).toBe('Milk');
        expect(res[0].medianGapDays).toBe(7);
        expect(res[0].dueInDays).toBeLessThan(0);
        expect(res[0].purchaseCount).toBe(4);
    });
    it('does not flag a product bought recently (within its gap)', () => {
        const map = new Map([
            ['Bread', [d('2026-06-20'), d('2026-06-27'), d('2026-07-04')]],
        ]);
        const res = (0, restock_predictor_1.predictRestock)(map, NOW);
        expect(res[0].dueInDays).toBeGreaterThan(0);
    });
    it('ignores products with fewer than 3 purchases', () => {
        const map = new Map([['Rare', [d('2026-06-01'), d('2026-07-01')]]]);
        expect((0, restock_predictor_1.predictRestock)(map, NOW)).toEqual([]);
    });
    it('sorts most-overdue first', () => {
        const map = new Map([
            ['A', [d('2026-06-24'), d('2026-07-01'), d('2026-07-07')]],
            ['B', [d('2026-06-01'), d('2026-06-08'), d('2026-06-15')]],
        ]);
        const res = (0, restock_predictor_1.predictRestock)(map, NOW);
        expect(res[0].canonicalName).toBe('B');
    });
    it('skips products whose median gap is zero (all-same-date purchases)', () => {
        const map = new Map([['Eggs', [d('2026-06-01'), d('2026-06-01'), d('2026-06-01')]]]);
        expect((0, restock_predictor_1.predictRestock)(map, NOW)).toEqual([]);
    });
    it('computes an even-count median gap as the average of the two middle gaps', () => {
        const map = new Map([['A', [d('2026-06-24'), d('2026-07-01'), d('2026-07-07')]]]);
        const res = (0, restock_predictor_1.predictRestock)(map, NOW);
        expect(res[0].medianGapDays).toBe(6.5);
    });
    it('handles out-of-order input dates by sorting internally', () => {
        const map = new Map([['Milk', [d('2026-06-21'), d('2026-06-07'), d('2026-06-28'), d('2026-06-14')]]]);
        const res = (0, restock_predictor_1.predictRestock)(map, NOW);
        expect(res[0].medianGapDays).toBe(7);
        expect(res[0].purchaseCount).toBe(4);
    });
});
//# sourceMappingURL=restock-predictor.spec.js.map