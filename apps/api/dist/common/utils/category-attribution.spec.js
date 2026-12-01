"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs = require("fs");
const path = require("path");
const category_attribution_1 = require("./category-attribution");
const GROCERIES = 'cat-groceries';
const HOUSEHOLD = 'cat-household';
const DEPOSIT = 'cat-deposit';
const splitReceipt = {
    amount: 240,
    categoryId: GROCERIES,
    categorySplits: [
        { categoryId: GROCERIES, amount: 180 },
        { categoryId: HOUSEHOLD, amount: 35 },
        { categoryId: DEPOSIT, amount: 25 },
    ],
};
const plainExpense = { amount: 240, categoryId: GROCERIES };
describe('attributeToCategories', () => {
    it('prefers the scalar categoryId over the category relation', () => {
        const parts = (0, category_attribution_1.attributeToCategories)({ amount: 10, categoryId: 'scalar', category: { id: 'relation' } });
        expect(parts).toEqual([{ categoryId: 'scalar', categoryName: 'Uncategorized', amount: 10 }]);
    });
    it('still reads the relation when no scalar is present', () => {
        const parts = (0, category_attribution_1.attributeToCategories)({ amount: 10, category: { id: 'relation', name: 'Food' } });
        expect(parts).toEqual([{ categoryId: 'relation', categoryName: 'Food', amount: 10 }]);
    });
    it('ignores soft-deleted splits', () => {
        const parts = (0, category_attribution_1.attributeToCategories)({
            amount: 100,
            categoryId: GROCERIES,
            categorySplits: [
                { categoryId: GROCERIES, amount: 100 },
                { categoryId: HOUSEHOLD, amount: 40, isDeleted: true },
            ],
        });
        expect(parts).toEqual([{ categoryId: GROCERIES, categoryName: 'Uncategorized', amount: 100 }]);
    });
    it('falls back to the own category when every split is soft-deleted', () => {
        const parts = (0, category_attribution_1.attributeToCategories)({
            amount: 100,
            categoryId: GROCERIES,
            categorySplits: [{ categoryId: HOUSEHOLD, amount: 100, isDeleted: true }],
        });
        expect(parts).toEqual([{ categoryId: GROCERIES, categoryName: 'Uncategorized', amount: 100 }]);
    });
    it('accepts the mobile field name `splits` as well as `categorySplits`', () => {
        const parts = (0, category_attribution_1.attributeToCategories)({
            amount: 240,
            categoryId: GROCERIES,
            splits: [
                { categoryId: GROCERIES, amount: 180 },
                { categoryId: HOUSEHOLD, amount: 60 },
            ],
        });
        expect(parts.map((p) => p.amount)).toEqual([180, 60]);
    });
});
describe('attributableAmountForCategories', () => {
    it('gives a split-only category its share — the reported bug', () => {
        expect((0, category_attribution_1.attributableAmountForCategories)(splitReceipt, new Set([HOUSEHOLD]))).toBe(35);
    });
    it('gives the deposit category its share and nothing else', () => {
        expect((0, category_attribution_1.attributableAmountForCategories)(splitReceipt, new Set([DEPOSIT]))).toBe(25);
    });
    it('stops the own category absorbing the whole receipt — the mirror bug', () => {
        expect((0, category_attribution_1.attributableAmountForCategories)(splitReceipt, new Set([GROCERIES]))).toBe(180);
    });
    it('sums to the receipt when the set covers every split', () => {
        const all = new Set([GROCERIES, HOUSEHOLD, DEPOSIT]);
        expect((0, category_attribution_1.attributableAmountForCategories)(splitReceipt, all)).toBe(240);
    });
    it('gives an unsplit expense its whole amount when its own category matches', () => {
        expect((0, category_attribution_1.attributableAmountForCategories)(plainExpense, new Set([GROCERIES]))).toBe(240);
    });
    it('gives zero when an unsplit expense belongs to another category', () => {
        expect((0, category_attribution_1.attributableAmountForCategories)(plainExpense, new Set([HOUSEHOLD]))).toBe(0);
    });
    it('gives zero for an empty set rather than the whole amount', () => {
        expect((0, category_attribution_1.attributableAmountForCategories)(splitReceipt, new Set())).toBe(0);
    });
    it('treats a non-numeric amount as zero rather than NaN', () => {
        const broken = { amount: 'not a number', categoryId: GROCERIES };
        expect((0, category_attribution_1.attributableAmountForCategories)(broken, new Set([GROCERIES]))).toBe(0);
    });
    it('ignores a split with no category id', () => {
        const orphan = {
            amount: 100,
            categoryId: GROCERIES,
            categorySplits: [
                { categoryId: GROCERIES, amount: 60 },
                { categoryId: null, amount: 40 },
            ],
        };
        expect((0, category_attribution_1.attributableAmountForCategories)(orphan, new Set([GROCERIES]))).toBe(60);
    });
});
describe('mirror drift guard (apps/api vs packages/shared-utils)', () => {
    const API_FILE = path.resolve(__dirname, 'category-attribution.ts');
    const SHARED_UTILS_FILE = path.resolve(__dirname, '../../../../../packages/shared-utils/src/formatting/category-attribution.ts');
    const START_MARKER = 'export interface AttributableSplit';
    function extractSharedPortion(source, label) {
        const startIdx = source.indexOf(START_MARKER);
        if (startIdx === -1) {
            throw new Error(`${label}: could not find "${START_MARKER}" -- has it been renamed?`);
        }
        return source.slice(startIdx);
    }
    it('keeps everything from AttributableSplit onward byte-identical between apps/api and packages/shared-utils', () => {
        const apiSource = fs.readFileSync(API_FILE, 'utf8').replace(/\r\n/g, '\n');
        const sharedUtilsSource = fs.readFileSync(SHARED_UTILS_FILE, 'utf8').replace(/\r\n/g, '\n');
        const apiShared = extractSharedPortion(apiSource, 'apps/api copy');
        const sharedUtilsShared = extractSharedPortion(sharedUtilsSource, 'shared-utils copy');
        if (apiShared !== sharedUtilsShared) {
            throw new Error('category-attribution.ts mirrors have drifted: ' +
                'apps/api/src/common/utils/category-attribution.ts and ' +
                'packages/shared-utils/src/formatting/category-attribution.ts must be ' +
                'byte-identical from "export interface AttributableSplit" through ' +
                'end-of-file. Update BOTH copies together.');
        }
        expect(apiShared).toBe(sharedUtilsShared);
    });
});
//# sourceMappingURL=category-attribution.spec.js.map