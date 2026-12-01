"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const semantic_filter_1 = require("./semantic-filter");
const identityConvert = (amount, cur) => ({
    amount,
    currencyCode: cur || 'USD',
});
const exp = (over) => ({
    id: 'x',
    description: null,
    merchant: null,
    category: null,
    amount: 0,
    currencyCode: 'PLN',
    ...over,
});
describe('semantic-filter util', () => {
    describe('buildCandidateLines', () => {
        it('numbers rows 1-based and appends merchant + category', () => {
            const lines = (0, semantic_filter_1.buildCandidateLines)([
                exp({ description: 'Beer', merchant: 'Zabka', category: 'Groceries' }),
                exp({ description: 'Milk' }),
            ]);
            expect(lines).toBe('1. Beer [Zabka] (Groceries)\n2. Milk');
        });
        it('falls back to a placeholder for empty descriptions', () => {
            const lines = (0, semantic_filter_1.buildCandidateLines)([exp({ description: '', merchant: 'Biedronka' })]);
            expect(lines).toBe('1. (no description) [Biedronka]');
        });
    });
    describe('parseMatchedIndices', () => {
        it('parses {"indices":[...]}', () => {
            expect([...(0, semantic_filter_1.parseMatchedIndices)('{"indices":[1,3]}', 5)]).toEqual([1, 3]);
        });
        it('parses a bare JSON array', () => {
            expect([...(0, semantic_filter_1.parseMatchedIndices)('[2, 4]', 5)]).toEqual([2, 4]);
        });
        it('accepts the legacy "ids" key holding numbers', () => {
            expect([...(0, semantic_filter_1.parseMatchedIndices)('{"ids":[1,2]}', 5)]).toEqual([1, 2]);
        });
        it('discards out-of-range and non-integer indices', () => {
            expect([...(0, semantic_filter_1.parseMatchedIndices)('{"indices":[0,1,6,3,"x",2.5]}', 5)]).toEqual([1, 3]);
        });
        it('falls back to regex on truncated / non-JSON output', () => {
            expect([...(0, semantic_filter_1.parseMatchedIndices)('indices: 1, 2, and 3', 5)]).toEqual([1, 2, 3]);
        });
        it('returns empty for empty input or zero count', () => {
            expect((0, semantic_filter_1.parseMatchedIndices)('', 5).size).toBe(0);
            expect((0, semantic_filter_1.parseMatchedIndices)('{"indices":[1]}', 0).size).toBe(0);
        });
        it('does not double-count regex numbers when JSON already parsed', () => {
            expect([...(0, semantic_filter_1.parseMatchedIndices)('{"indices":[2]}', 5)]).toEqual([2]);
        });
    });
    describe('deterministicMatchIndices', () => {
        it('matches substring in description case-insensitively', () => {
            const list = [exp({ description: 'ŻYWIEC beer' }), exp({ description: 'Milk' })];
            expect([...(0, semantic_filter_1.deterministicMatchIndices)(list, 'żywiec')]).toEqual([1]);
        });
        it('matches on merchant and category too', () => {
            const list = [
                exp({ description: 'lunch', merchant: 'Netflix' }),
                exp({ description: 'x', category: 'Netflix bills' }),
                exp({ description: 'nope' }),
            ];
            expect([...(0, semantic_filter_1.deterministicMatchIndices)(list, 'netflix')]).toEqual([1, 2]);
        });
        it('returns empty for a blank keyword', () => {
            expect((0, semantic_filter_1.deterministicMatchIndices)([exp({ description: 'a' })], '  ').size).toBe(0);
        });
        it('does NOT cross languages (that is the LLM job)', () => {
            expect((0, semantic_filter_1.deterministicMatchIndices)([exp({ description: 'Beer' })], 'пиво').size).toBe(0);
        });
    });
    describe('selectByIndices', () => {
        it('selects by 1-based index preserving order', () => {
            const list = [exp({ id: 'a' }), exp({ id: 'b' }), exp({ id: 'c' })];
            expect((0, semantic_filter_1.selectByIndices)(list, new Set([1, 3])).map((e) => e.id)).toEqual(['a', 'c']);
        });
    });
    describe('buildSearchUnits', () => {
        it('expands an itemized receipt into one unit per line item (amount = item price)', () => {
            const units = (0, semantic_filter_1.buildSearchUnits)([
                {
                    id: 'exp1',
                    amount: 150,
                    currencyCode: 'PLN',
                    description: 'Biedronka (15 items)',
                    merchant: 'Biedronka',
                    category: 'Groceries',
                    items: [
                        { id: 'i1', description: 'PIWO HEINEKEN 0,5B', canonicalName: null, totalPrice: 49.9 },
                        { id: 'i2', description: 'Mleko', canonicalName: 'Mleko', totalPrice: 4.5 },
                    ],
                },
            ], identityConvert);
            expect(units).toEqual([
                { id: 'i1', expenseId: 'exp1', isItem: true, description: 'PIWO HEINEKEN 0,5B', merchant: 'Biedronka', category: 'Groceries', amount: 49.9, currencyCode: 'PLN', date: undefined },
                { id: 'i2', expenseId: 'exp1', isItem: true, description: 'Mleko', merchant: 'Biedronka', category: 'Groceries', amount: 4.5, currencyCode: 'PLN', date: undefined },
            ]);
        });
        it('prefers canonicalName over raw description for the item label', () => {
            const units = (0, semantic_filter_1.buildSearchUnits)([{ id: 'e', amount: 10, currencyCode: 'PLN', items: [{ id: 'i', description: 'PIWO ŻYW 0,5L PUSZ', canonicalName: 'Piwo Żywiec', totalPrice: 5 }] }], identityConvert);
            expect(units[0].description).toBe('Piwo Żywiec');
        });
        it('emits a single expense-level unit when there are no items', () => {
            const units = (0, semantic_filter_1.buildSearchUnits)([{ id: 'e', amount: 8, currencyCode: 'PLN', description: 'Beer', merchant: null, category: 'Alcohol', items: [] }], identityConvert);
            expect(units).toEqual([
                { id: 'e', expenseId: 'e', isItem: false, description: 'Beer', merchant: null, category: 'Alcohol', amount: 8, currencyCode: 'PLN', date: undefined },
            ]);
        });
        it('applies the FX converter to both expense- and item-level amounts', () => {
            const half = (amount) => ({ amount: amount / 2, currencyCode: 'USD' });
            const units = (0, semantic_filter_1.buildSearchUnits)([
                { id: 'e1', amount: 8, currencyCode: 'PLN', description: 'Beer', items: [] },
                { id: 'e2', amount: 100, currencyCode: 'PLN', items: [{ id: 'i', description: 'Piwo', totalPrice: 20 }] },
            ], half);
            expect(units.map((u) => [u.id, u.amount, u.currencyCode])).toEqual([
                ['e1', 4, 'USD'],
                ['i', 10, 'USD'],
            ]);
        });
    });
    describe('computeTotalsByCurrency', () => {
        it('sums per currency and rounds to cents', () => {
            const totals = (0, semantic_filter_1.computeTotalsByCurrency)([
                exp({ amount: 10.1, currencyCode: 'PLN' }),
                exp({ amount: 5.05, currencyCode: 'PLN' }),
                exp({ amount: 2, currencyCode: 'USD' }),
            ]);
            expect(totals).toEqual({ PLN: 15.15, USD: 2 });
        });
        it('defaults missing currency to USD', () => {
            expect((0, semantic_filter_1.computeTotalsByCurrency)([exp({ amount: 3, currencyCode: null })])).toEqual({ USD: 3 });
        });
    });
});
//# sourceMappingURL=semantic-filter.spec.js.map