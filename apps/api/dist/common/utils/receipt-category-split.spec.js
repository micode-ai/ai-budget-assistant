"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_category_split_1 = require("./receipt-category-split");
const item = (index, amount, categoryId, categoryName = categoryId) => ({ index, amount, categoryId, categoryName });
describe('buildCategorySplits', () => {
    it('splits a clean receipt and sums exactly to the total', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 180, 'c-food', 'Groceries'), item(1, 35, 'c-home', 'Household'), item(2, 25, 'c-alc', 'Alcohol')],
            total: 240,
        });
        expect(splits.map((s) => [s.categoryId, s.amount])).toEqual([
            ['c-food', 180],
            ['c-home', 35],
            ['c-alc', 25],
        ]);
        expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBe(240);
    });
    it('is sorted by amount descending', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 10, 'c-a'), item(1, 90, 'c-b')],
            total: 100,
        });
        expect(splits.map((s) => s.categoryId)).toEqual(['c-b', 'c-a']);
    });
    it('gives the residual from unassigned lines to the largest group', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 100, 'c-a'), item(1, 40, 'c-b'), item(2, 10, null, null)],
            total: 150,
        });
        expect(splits.find((s) => s.categoryId === 'c-a').amount).toBe(110);
        expect(splits.find((s) => s.categoryId === 'c-b').amount).toBe(40);
        expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBe(150);
    });
    it('absorbs a negative residual (a discount) into the largest group', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 100, 'c-a'), item(1, 40, 'c-b')],
            total: 135,
        });
        expect(splits.find((s) => s.categoryId === 'c-a').amount).toBe(95);
        expect(splits.find((s) => s.categoryId === 'c-b').amount).toBe(40);
        expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBe(135);
    });
    it('refuses to split when items are further from the total than the tolerance', () => {
        expect((0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 100, 'c-a'), item(1, 40, 'c-b')],
            total: 240,
        })).toEqual([]);
    });
    it('refuses to split when the residual would wipe out the largest group', () => {
        expect((0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 3, 'c-a'), item(1, 2, 'c-b')],
            total: 2,
            config: { tolerancePct: 200 },
        })).toEqual([]);
    });
    it('returns nothing when fewer than two categories are present', () => {
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: [item(0, 50, 'c-a'), item(1, 50, 'c-a')], total: 100 })).toEqual([]);
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: [item(0, 100, null, null)], total: 100 })).toEqual([]);
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: [], total: 100 })).toEqual([]);
    });
    it('returns nothing for a non-positive or non-finite total', () => {
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: [item(0, 5, 'c-a'), item(1, 5, 'c-b')], total: 0 })).toEqual([]);
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: [item(0, 5, 'c-a'), item(1, 5, 'c-b')], total: Number.NaN })).toEqual([]);
    });
    it('makes percentages sum to exactly 100', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 33.33, 'c-a'), item(1, 33.33, 'c-b'), item(2, 33.34, 'c-c')],
            total: 100,
        });
        expect(splits.reduce((sum, s) => sum + s.percentage, 0)).toBe(100);
    });
    it('reports which lines produced each group', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 10, 'c-a'), item(1, 5, 'c-b'), item(2, 20, 'c-a')],
            total: 35,
        });
        expect(splits.find((s) => s.categoryId === 'c-a').itemIndexes).toEqual([0, 2]);
    });
    it('ignores lines with a non-positive or non-finite amount', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 100, 'c-a'), item(1, 40, 'c-b'), item(2, 0, 'c-c'), item(3, Number.NaN, 'c-d')],
            total: 140,
        });
        expect(splits.map((s) => s.categoryId)).toEqual(['c-a', 'c-b']);
    });
    it('defaults the tolerance to 5 percent', () => {
        expect(receipt_category_split_1.RECEIPT_SPLIT_DEFAULTS.tolerancePct).toBe(5);
    });
    it('returns amounts correct to the cent with awkward floating-point numbers', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 6.66, 'c-a'), item(1, 6.66, 'c-b'), item(2, 6.67, 'c-c')],
            total: 19.99,
        });
        const amounts = splits.map((s) => s.amount).sort((a, b) => a - b);
        expect(amounts).toEqual([6.66, 6.66, 6.67]);
        const sumCents = Math.round(splits.reduce((sum, s) => sum + s.amount, 0) * 100);
        expect(sumCents).toBe(1999);
    });
    describe('returnable-packaging deposits', () => {
        it('counts a deposit as part of the total the lines cannot explain', () => {
            const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-beer', 'Beer')];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 244.5, deposit: 4.5 });
            expect(splits).toHaveLength(2);
            expect(splits.reduce((sum, s) => sum + Math.round(s.amount * 100), 0)).toBe(24450);
        });
        it('still refuses when the gap is real even after allowing for the deposit', () => {
            const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-beer', 'Beer')];
            expect((0, receipt_category_split_1.buildCategorySplits)({ items, total: 204.5, deposit: 4.5 })).toEqual([]);
        });
        it('ignores a deposit that is absent, zero or nonsense', () => {
            const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-beer', 'Beer')];
            for (const deposit of [undefined, null, 0, -5, Number.NaN]) {
                expect((0, receipt_category_split_1.buildCategorySplits)({ items, total: 240, deposit })).toHaveLength(2);
            }
        });
        it('allows for a discount and a deposit on the same receipt', () => {
            const items = [
                item(0, 200, 'c-food', 'Groceries'),
                item(1, 79.82, 'c-beer', 'Beer'),
                item(2, 20, 'c-fun', 'Entertainment'),
            ];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 233.98, discount: 70.34, deposit: 4.5 });
            expect(splits).toHaveLength(3);
            expect(splits.reduce((sum, s) => sum + Math.round(s.amount * 100), 0)).toBe(23398);
        });
    });
    describe('deposit as its own group', () => {
        const depositGroup = { categoryId: 'c-dep', categoryName: 'Kaucja' };
        it('emits the deposit as a group of exactly the deposit amount', () => {
            const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-beer', 'Beer')];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 244.5, deposit: 4.5, depositGroup });
            expect(splits.find((s) => s.categoryId === 'c-dep')?.amount).toBe(4.5);
            expect(splits.reduce((sum, s) => sum + Math.round(s.amount * 100), 0)).toBe(24450);
        });
        it('carries no item indexes, because no line of the receipt is the deposit', () => {
            const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-beer', 'Beer')];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 244.5, deposit: 4.5, depositGroup });
            expect(splits.find((s) => s.categoryId === 'c-dep')?.itemIndexes).toEqual([]);
        });
        it('counts toward the two-category minimum, so one category plus a deposit splits', () => {
            const items = [item(0, 200, 'c-food', 'Groceries')];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 204.5, deposit: 4.5, depositGroup });
            expect(splits.map((s) => s.categoryId).sort()).toEqual(['c-dep', 'c-food']);
            expect(splits.reduce((sum, s) => sum + Math.round(s.amount * 100), 0)).toBe(20450);
        });
        it('is not a split on its own, with no line categories behind it', () => {
            expect((0, receipt_category_split_1.buildCategorySplits)({ items: [item(0, 200, null, null)], total: 204.5, deposit: 4.5, depositGroup })).toEqual([]);
        });
        it('keeps the residual off the deposit, which is an exact printed figure', () => {
            const items = [
                item(0, 180, 'c-food', 'Groceries'),
                item(1, 60, 'c-beer', 'Beer'),
                item(2, 5, null, null),
            ];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 249.5, deposit: 4.5, depositGroup });
            expect(splits.find((s) => s.categoryId === 'c-dep')?.amount).toBe(4.5);
            expect(splits.find((s) => s.categoryId === 'c-food')?.amount).toBe(185);
        });
        it('leaves the discount off the deposit too', () => {
            const items = [item(0, 120, 'c-food', 'Groceries'), item(1, 80, 'c-beer', 'Beer')];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 184.5, discount: 20, deposit: 4.5, depositGroup });
            expect(splits.find((s) => s.categoryId === 'c-dep')?.amount).toBe(4.5);
            expect(splits.reduce((sum, s) => sum + Math.round(s.amount * 100), 0)).toBe(18450);
        });
        it('ignores the group when there is no deposit to put in it', () => {
            const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-beer', 'Beer')];
            const splits = (0, receipt_category_split_1.buildCategorySplits)({ items, total: 240, deposit: 0, depositGroup });
            expect(splits.map((s) => s.categoryId)).not.toContain('c-dep');
        });
    });
});
describe('rescaleSplits', () => {
    it('scales every share proportionally and sums exactly to the new total', () => {
        const out = (0, receipt_category_split_1.rescaleSplits)([{ categoryId: 'c-a', amount: 100 }, { categoryId: 'c-b', amount: 40 }], 70);
        expect(out.find((s) => s.categoryId === 'c-a').amount).toBe(50);
        expect(out.find((s) => s.categoryId === 'c-b').amount).toBe(20);
        expect(Math.round(out.reduce((sum, s) => sum + s.amount, 0) * 100)).toBe(7000);
    });
    it('gives the rounding residual to the largest share so the sum stays exact', () => {
        const out = (0, receipt_category_split_1.rescaleSplits)([{ categoryId: 'c-a', amount: 1 }, { categoryId: 'c-b', amount: 1 }, { categoryId: 'c-c', amount: 1 }], 10);
        expect(Math.round(out.reduce((sum, s) => sum + s.amount, 0) * 100)).toBe(1000);
        expect(Math.round(out.reduce((sum, s) => sum + s.percentage, 0) * 100)).toBe(10000);
    });
    it('keeps a manual split alive when the amount barely moves', () => {
        const out = (0, receipt_category_split_1.rescaleSplits)([{ categoryId: 'c-a', amount: 150 }, { categoryId: 'c-b', amount: 50 }], 201);
        expect(out).toHaveLength(2);
        expect(Math.round(out.reduce((sum, s) => sum + s.amount, 0) * 100)).toBe(20100);
    });
    it('returns nothing for a non-positive or non-finite total', () => {
        const splits = [{ categoryId: 'c-a', amount: 10 }, { categoryId: 'c-b', amount: 10 }];
        expect((0, receipt_category_split_1.rescaleSplits)(splits, 0)).toEqual([]);
        expect((0, receipt_category_split_1.rescaleSplits)(splits, Number.NaN)).toEqual([]);
    });
    it('returns nothing when the existing shares sum to zero, since there is no ratio to scale by', () => {
        expect((0, receipt_category_split_1.rescaleSplits)([{ categoryId: 'c-a', amount: 0 }, { categoryId: 'c-b', amount: 0 }], 100)).toEqual([]);
    });
    it('returns nothing for an empty set', () => {
        expect((0, receipt_category_split_1.rescaleSplits)([], 100)).toEqual([]);
    });
    it('is deterministic for equal shares', () => {
        const args = [
            { categoryId: 'c-b', amount: 5 },
            { categoryId: 'c-a', amount: 5 },
        ];
        expect((0, receipt_category_split_1.rescaleSplits)(args, 10)).toEqual((0, receipt_category_split_1.rescaleSplits)([...args].reverse(), 10));
    });
});
describe('buildCategorySplits with a basket-level discount', () => {
    const lidl = () => [
        item(0, 49.9, 'c-alc', 'Alcohol'),
        item(1, 49.98, 'c-care', 'Health'),
        item(2, 101.27, 'c-food', 'Groceries'),
    ];
    it('refuses without the discount, because the lines then look 10% adrift', () => {
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: lidl(), total: 182.93 })).toEqual([]);
    });
    it('splits once the discount explains the gap, still summing exactly', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({ items: lidl(), total: 182.93, discount: 25 });
        expect(splits).toHaveLength(3);
        expect(splits.reduce((sum, s) => sum + Math.round(s.amount * 100), 0)).toBe(18293);
    });
    it('spreads the known discount proportionally, leaving the unexplained rest on the largest group', () => {
        const byId = new Map((0, receipt_category_split_1.buildCategorySplits)({ items: lidl(), total: 182.93, discount: 25 }).map((s) => [s.categoryId, s.amount]));
        expect(byId.get('c-alc')).toBeCloseTo(43.7, 2);
        expect(byId.get('c-care')).toBeCloseTo(43.77, 2);
        expect(byId.get('c-food')).toBeCloseTo(95.46, 2);
    });
    it('ignores a discount that is zero, negative or not a number', () => {
        for (const discount of [0, -5, Number.NaN, null, undefined]) {
            expect((0, receipt_category_split_1.buildCategorySplits)({ items: lidl(), total: 182.93, discount })).toEqual([]);
        }
    });
    it('still refuses when the discount does not explain the gap', () => {
        expect((0, receipt_category_split_1.buildCategorySplits)({ items: lidl(), total: 150, discount: 5 })).toEqual([]);
    });
    it('refuses rather than publish a group the discount rounded away to nothing', () => {
        const splits = (0, receipt_category_split_1.buildCategorySplits)({
            items: [item(0, 100, 'c-food', 'Groceries'), item(1, 0.01, 'c-alc', 'Alcohol')],
            total: 50,
            discount: 50.01,
        });
        expect(splits).toEqual([]);
    });
    it('leaves a receipt without a discount exactly as it was', () => {
        const items = [item(0, 180, 'c-food', 'Groceries'), item(1, 60, 'c-alc', 'Alcohol')];
        expect((0, receipt_category_split_1.buildCategorySplits)({ items, total: 240, discount: 0 })).toEqual((0, receipt_category_split_1.buildCategorySplits)({ items, total: 240 }));
    });
});
describe('receiptTotalsReconcile — coupon receipts', () => {
    it('reconciles a basket paid mostly with coupons when the lines are close', () => {
        expect((0, receipt_category_split_1.receiptTotalsReconcile)({ items: [{ amount: 1000 }, { amount: 754.7 }], total: 86.1, discount: 1660 })).toBe(true);
    });
    it('still refuses lines that are far from the receipt', () => {
        expect((0, receipt_category_split_1.receiptTotalsReconcile)({ items: [{ amount: 1000 }, { amount: 900 }], total: 86.1, discount: 1660 })).toBe(false);
    });
    it('is unchanged for an ordinary receipt', () => {
        expect((0, receipt_category_split_1.receiptTotalsReconcile)({ items: [{ amount: 60 }, { amount: 30 }], total: 100 })).toBe(false);
        expect((0, receipt_category_split_1.receiptTotalsReconcile)({ items: [{ amount: 60 }, { amount: 37 }], total: 100 })).toBe(true);
    });
});
//# sourceMappingURL=receipt-category-split.spec.js.map