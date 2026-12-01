"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs = require("fs");
const path = require("path");
const financial_month_1 = require("./financial-month");
describe('normalizeAnchorDay', () => {
    it('accepts 1..31', () => {
        expect((0, financial_month_1.normalizeAnchorDay)(1)).toBe(1);
        expect((0, financial_month_1.normalizeAnchorDay)(10)).toBe(10);
        expect((0, financial_month_1.normalizeAnchorDay)(31)).toBe(31);
    });
    it('degrades anything invalid to null instead of throwing', () => {
        expect((0, financial_month_1.normalizeAnchorDay)(0)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)(32)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)(-5)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)(10.5)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)(NaN)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)(null)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)(undefined)).toBeNull();
        expect((0, financial_month_1.normalizeAnchorDay)('10')).toBeNull();
    });
});
describe('financialMonth', () => {
    it('null anchor returns the calendar month', () => {
        const { start, end } = (0, financial_month_1.financialMonth)(new Date(2026, 7, 15, 9, 30), null);
        expect(start).toEqual(new Date(2026, 7, 1, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 7, 31, 23, 59, 59, 999));
    });
    it('anchor 1 equals the calendar month', () => {
        const cal = (0, financial_month_1.financialMonth)(new Date(2026, 7, 15), null);
        const anchored = (0, financial_month_1.financialMonth)(new Date(2026, 7, 15), 1);
        expect(anchored.start).toEqual(cal.start);
        expect(anchored.end).toEqual(cal.end);
    });
    it('after the anchor, the period starts this month', () => {
        const { start, end } = (0, financial_month_1.financialMonth)(new Date(2026, 7, 15), 10);
        expect(start).toEqual(new Date(2026, 7, 10, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 8, 9, 23, 59, 59, 999));
    });
    it('before the anchor, the period started last month', () => {
        const { start, end } = (0, financial_month_1.financialMonth)(new Date(2026, 7, 3), 10);
        expect(start).toEqual(new Date(2026, 6, 10, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 7, 9, 23, 59, 59, 999));
    });
    it('exactly on the anchor day, the period starts today', () => {
        const { start } = (0, financial_month_1.financialMonth)(new Date(2026, 7, 10, 0, 0, 0, 0), 10);
        expect(start).toEqual(new Date(2026, 7, 10, 0, 0, 0, 0));
    });
    it('clamps anchor 31 to the last day of February', () => {
        const { start, end } = (0, financial_month_1.financialMonth)(new Date(2026, 1, 28), 31);
        expect(start).toEqual(new Date(2026, 1, 28, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 2, 30, 23, 59, 59, 999));
    });
    it('before the clamped anchor, is still inside the January period', () => {
        const { start, end } = (0, financial_month_1.financialMonth)(new Date(2026, 1, 15), 31);
        expect(start).toEqual(new Date(2026, 0, 31, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 1, 27, 23, 59, 59, 999));
    });
    it('clamps anchor 31 to 29 February in a leap year', () => {
        const { start } = (0, financial_month_1.financialMonth)(new Date(2028, 1, 29), 31);
        expect(start).toEqual(new Date(2028, 1, 29, 0, 0, 0, 0));
    });
    it('crosses the year boundary backwards', () => {
        const { start, end } = (0, financial_month_1.financialMonth)(new Date(2026, 0, 5), 10);
        expect(start).toEqual(new Date(2025, 11, 10, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 0, 9, 23, 59, 59, 999));
    });
    it('out-of-range anchor falls back to the calendar month', () => {
        const { start } = (0, financial_month_1.financialMonth)(new Date(2026, 7, 15), 99);
        expect(start).toEqual(new Date(2026, 7, 1, 0, 0, 0, 0));
    });
});
describe('shiftFinancialMonth', () => {
    it('steps back one calendar month from the 31st without overflowing', () => {
        const ref = (0, financial_month_1.shiftFinancialMonth)(new Date(2026, 2, 31), -1, null);
        const { start } = (0, financial_month_1.financialMonth)(ref, null);
        expect(start).toEqual(new Date(2026, 1, 1, 0, 0, 0, 0));
    });
    it('steps back one anchored period', () => {
        const ref = (0, financial_month_1.shiftFinancialMonth)(new Date(2026, 7, 15), -1, 10);
        const { start, end } = (0, financial_month_1.financialMonth)(ref, 10);
        expect(start).toEqual(new Date(2026, 6, 10, 0, 0, 0, 0));
        expect(end).toEqual(new Date(2026, 7, 9, 23, 59, 59, 999));
    });
    it('steps forward across the year boundary', () => {
        const ref = (0, financial_month_1.shiftFinancialMonth)(new Date(2026, 11, 20), 1, 10);
        const { start } = (0, financial_month_1.financialMonth)(ref, 10);
        expect(start).toEqual(new Date(2027, 0, 10, 0, 0, 0, 0));
    });
    it('delta 0 stays in the same period', () => {
        const ref = (0, financial_month_1.shiftFinancialMonth)(new Date(2026, 7, 15), 0, 10);
        const { start } = (0, financial_month_1.financialMonth)(ref, 10);
        expect(start).toEqual(new Date(2026, 7, 10, 0, 0, 0, 0));
    });
});
describe('mirror drift guard (apps/api vs packages/shared-utils)', () => {
    const API_FILE = path.resolve(__dirname, 'financial-month.ts');
    const SHARED_UTILS_FILE = path.resolve(__dirname, '../../../../../packages/shared-utils/src/formatting/financial-month.ts');
    const START_MARKER = 'export function normalizeAnchorDay';
    const END_FN_MARKER = 'export function shiftFinancialMonth';
    function extractSharedPortion(source, label) {
        const startIdx = source.indexOf(START_MARKER);
        if (startIdx === -1) {
            throw new Error(`${label}: could not find "${START_MARKER}" -- has it been renamed?`);
        }
        const shiftIdx = source.indexOf(END_FN_MARKER, startIdx);
        if (shiftIdx === -1) {
            throw new Error(`${label}: could not find "${END_FN_MARKER}" -- has it been renamed?`);
        }
        const braceStart = source.indexOf('{', shiftIdx);
        if (braceStart === -1) {
            throw new Error(`${label}: "${END_FN_MARKER}" has no function body`);
        }
        let depth = 0;
        let i = braceStart;
        for (; i < source.length; i++) {
            if (source[i] === '{')
                depth++;
            else if (source[i] === '}') {
                depth--;
                if (depth === 0)
                    break;
            }
        }
        if (depth !== 0) {
            throw new Error(`${label}: unbalanced braces while scanning "${END_FN_MARKER}"`);
        }
        return source.slice(startIdx, i + 1);
    }
    it('keeps normalizeAnchorDay..shiftFinancialMonth byte-identical between apps/api and packages/shared-utils', () => {
        const apiSource = fs.readFileSync(API_FILE, 'utf8').replace(/\r\n/g, '\n');
        const sharedUtilsSource = fs.readFileSync(SHARED_UTILS_FILE, 'utf8').replace(/\r\n/g, '\n');
        const apiShared = extractSharedPortion(apiSource, 'apps/api copy');
        const sharedUtilsShared = extractSharedPortion(sharedUtilsSource, 'shared-utils copy');
        if (apiShared !== sharedUtilsShared) {
            throw new Error('financial-month.ts mirrors have drifted: ' +
                'apps/api/src/common/utils/financial-month.ts and ' +
                'packages/shared-utils/src/formatting/financial-month.ts must be ' +
                'byte-identical from "export function normalizeAnchorDay" through the ' +
                'end of "shiftFinancialMonth". Update BOTH copies together.');
        }
        expect(apiShared).toBe(sharedUtilsShared);
    });
});
//# sourceMappingURL=financial-month.spec.js.map