"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const parse_amount_1 = require("./parse-amount");
describe('parseAmount BRL', () => {
    it('reads "25 BRL" as BRL', () => {
        expect((0, parse_amount_1.parseAmount)('25 BRL lunch')).toEqual({ amount: 25, currencyCode: 'BRL', description: 'lunch' });
    });
    it('reads the R$ prefix as BRL, not USD', () => {
        expect((0, parse_amount_1.parseAmount)('R$ 25,90 padaria')).toEqual({ amount: 25.9, currencyCode: 'BRL', description: 'padaria' });
        expect((0, parse_amount_1.parseAmount)('R$25')).toEqual({ amount: 25, currencyCode: 'BRL', description: undefined });
    });
    it('reads the R$ suffix and "reais" as BRL', () => {
        expect((0, parse_amount_1.parseAmount)('25 R$ taxi')?.currencyCode).toBe('BRL');
        expect((0, parse_amount_1.parseAmount)('25 reais taxi')?.currencyCode).toBe('BRL');
    });
    it('does not read the word "real" as BRL', () => {
        expect((0, parse_amount_1.parseAmount)('50 real estate fee')?.currencyCode).toBeUndefined();
    });
    it('still reads a bare $ as USD', () => {
        expect((0, parse_amount_1.parseAmount)('$25')?.currencyCode).toBe('USD');
    });
});
//# sourceMappingURL=parse-amount.spec.js.map