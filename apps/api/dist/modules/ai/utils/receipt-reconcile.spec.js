"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_reconcile_1 = require("./receipt-reconcile");
const receipt = (lines, over = {}) => ({
    items: lines.map((totalPrice) => ({ totalPrice })),
    discount: over.discount ?? null,
    deposit: over.deposit ?? null,
    total: over.total ?? 100,
});
describe('reconciliationGapPct', () => {
    it('measures the lines against the total, allowing for discount and deposit', () => {
        expect((0, receipt_reconcile_1.reconciliationGapPct)(receipt([120, 80], { discount: 20, deposit: 5, total: 185 }))).toBe(0);
    });
    it('reports the shortfall as a percentage of the total', () => {
        expect((0, receipt_reconcile_1.reconciliationGapPct)(receipt([90], { total: 100 }))).toBe(10);
    });
    it('is unsigned — over-reading and under-reading are both discrepancies', () => {
        expect((0, receipt_reconcile_1.reconciliationGapPct)(receipt([110], { total: 100 }))).toBeCloseTo(9.09, 2);
        expect((0, receipt_reconcile_1.reconciliationGapPct)(receipt([90], { total: 100 }))).toBe(10);
    });
    it('measures a coupon receipt against what was read, not the small amount due', () => {
        const r = receipt([1000, 754.7], { discount: 1660, total: 86.1 });
        expect((0, receipt_reconcile_1.reconciliationGapPct)(r)).toBeCloseTo((8.6 / 1754.7) * 100, 3);
        expect((0, receipt_reconcile_1.needsReread)(r, receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT)).toBe(false);
    });
    it('still flags a coupon receipt whose lines are badly off', () => {
        const r = receipt([1000, 900], { discount: 1660, total: 86.1 });
        expect((0, receipt_reconcile_1.needsReread)(r, receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT)).toBe(true);
    });
    it('cannot be measured without usable lines or a usable total', () => {
        expect((0, receipt_reconcile_1.reconciliationGapPct)({ items: [], discount: null, deposit: null, total: 100 })).toBeNull();
        expect((0, receipt_reconcile_1.reconciliationGapPct)(receipt([50], { total: 0 }))).toBeNull();
        expect((0, receipt_reconcile_1.reconciliationGapPct)({ items: null, discount: null, deposit: null, total: 100 })).toBeNull();
        expect((0, receipt_reconcile_1.reconciliationGapPct)(receipt([Number.NaN], { total: 100 }))).toBeNull();
    });
});
describe('needsReread', () => {
    it('accepts a read whose lines describe the receipt', () => {
        expect((0, receipt_reconcile_1.needsReread)(receipt([98], { total: 100 }), receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT)).toBe(false);
    });
    it('asks for another read when they do not', () => {
        expect((0, receipt_reconcile_1.needsReread)(receipt([140], { total: 100 }), receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT)).toBe(true);
    });
    it('does not ask when the gap cannot be measured, since a re-read cannot fix that', () => {
        expect((0, receipt_reconcile_1.needsReread)({ items: [], discount: null, deposit: null, total: 100 }, 5)).toBe(false);
    });
});
describe('betterRead', () => {
    const scanOne = receipt([345.16], { discount: 70.34, deposit: 4.5, total: 233.98 });
    const scanTwo = receipt([294.28], { discount: 70.34, deposit: 4.5, total: 233.98 });
    const scanThree = receipt([311.97], { discount: 18.97, deposit: 4.5, total: 233.98 });
    it('keeps whichever read describes the receipt more closely', () => {
        expect((0, receipt_reconcile_1.betterRead)(scanThree, scanTwo)).toBe(scanTwo);
        expect((0, receipt_reconcile_1.betterRead)(scanTwo, scanThree)).toBe(scanTwo);
        expect((0, receipt_reconcile_1.betterRead)(scanOne, scanTwo)).toBe(scanTwo);
    });
    it('keeps the first read when the second is no better, so a re-read cannot make things worse', () => {
        expect((0, receipt_reconcile_1.betterRead)(scanTwo, scanTwo)).toBe(scanTwo);
        expect((0, receipt_reconcile_1.betterRead)(scanTwo, scanOne)).toBe(scanTwo);
    });
    it('keeps the first read when the second cannot be measured at all', () => {
        const unmeasurable = { items: [], discount: null, deposit: null, total: 233.98 };
        expect((0, receipt_reconcile_1.betterRead)(scanThree, unmeasurable)).toBe(scanThree);
    });
});
describe('isDiscountAlreadyInLines', () => {
    const TOL = receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT;
    it('detects a discount whose value the line items already have taken off', () => {
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([2.09, 13.99], { discount: 3.01, total: 16.08 }), TOL)).toBe(true);
    });
    it('detects it through an already-included per-item discount too', () => {
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([10.99, 10.99, 14.49, 5.59, 4.79], { discount: 10, total: 46.85 }), TOL)).toBe(true);
    });
    it('leaves a real discount alone: gross lines less the discount are what make the total', () => {
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([152.2], { discount: 55.05, deposit: 1, total: 98.15 }), TOL)).toBe(false);
    });
    it('has nothing to say when no discount was reported', () => {
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([16.08], { discount: null, total: 16.08 }), TOL)).toBe(false);
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([16.08], { discount: 0, total: 16.08 }), TOL)).toBe(false);
    });
    it('has nothing to say when the lines reconcile neither way — that is a misread, not a spurious discount', () => {
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([137.91], { discount: 55.05, deposit: 1, total: 98.15 }), TOL)).toBe(false);
    });
    it('has nothing to say when the question cannot be asked', () => {
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)({ items: [], discount: 5, deposit: null, total: 100 }, TOL)).toBe(false);
        expect((0, receipt_reconcile_1.isDiscountAlreadyInLines)(receipt([50], { discount: 5, total: 0 }), TOL)).toBe(false);
    });
});
//# sourceMappingURL=receipt-reconcile.spec.js.map