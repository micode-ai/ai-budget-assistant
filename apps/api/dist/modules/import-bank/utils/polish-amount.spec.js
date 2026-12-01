"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const polish_amount_1 = require("./polish-amount");
describe('parsePolishAmount', () => {
    it('parses signed Polish amount with currency suffix', () => {
        expect((0, polish_amount_1.parsePolishAmount)('1 500,00 PLN')).toBe(1500);
        expect((0, polish_amount_1.parsePolishAmount)('-50,99 PLN')).toBe(-50.99);
    });
    it('parses unsigned bare amounts', () => {
        expect((0, polish_amount_1.parsePolishAmount)('1500,00')).toBe(1500);
        expect((0, polish_amount_1.parsePolishAmount)('0,01')).toBe(0.01);
    });
    it('parses standard-format amounts (period decimal)', () => {
        expect((0, polish_amount_1.parsePolishAmount)('1500.00')).toBe(1500);
        expect((0, polish_amount_1.parsePolishAmount)('1,234.56')).toBe(1234.56);
    });
    it('handles thousand separator with NBSP', () => {
        expect((0, polish_amount_1.parsePolishAmount)('1 500,00')).toBe(1500);
    });
    it('returns NaN for empty / dash markers', () => {
        expect((0, polish_amount_1.parsePolishAmount)('')).toBeNaN();
        expect((0, polish_amount_1.parsePolishAmount)('-')).toBeNaN();
    });
    it('parses with explicit format hint "standard"', () => {
        expect((0, polish_amount_1.parsePolishAmount)('1,234.56', 'standard')).toBe(1234.56);
    });
});
//# sourceMappingURL=polish-amount.spec.js.map