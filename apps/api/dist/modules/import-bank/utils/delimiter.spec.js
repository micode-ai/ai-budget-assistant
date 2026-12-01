"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const delimiter_1 = require("./delimiter");
describe('sniffDelimiter', () => {
    it('detects semicolon', () => {
        expect((0, delimiter_1.sniffDelimiter)('#Data operacji;#Kwota;#Opis\n2026-01-01;-12,00;Sklep')).toBe(';');
    });
    it('detects comma', () => {
        expect((0, delimiter_1.sniffDelimiter)('Type,Product,Started Date,Amount\nCARD_PAYMENT,Current,2026-01-15,-50.00')).toBe(',');
    });
    it('detects tab', () => {
        expect((0, delimiter_1.sniffDelimiter)('Date\tAmount\tDescription\n2026-01-01\t-12.00\tShop')).toBe('\t');
    });
    it('prefers the delimiter that yields a consistent column count', () => {
        const text = 'Data;Kwota;Opis\n2026-01-01;-12,00;"Sklep, Warszawa"\n2026-01-02;-8,00;"Kawa, duza"';
        expect((0, delimiter_1.sniffDelimiter)(text)).toBe(';');
    });
    it('falls back to semicolon on a single-column file', () => {
        expect((0, delimiter_1.sniffDelimiter)('OnlyOneColumn\nvalue')).toBe(';');
    });
    it('falls back to semicolon on empty input', () => {
        expect((0, delimiter_1.sniffDelimiter)('')).toBe(';');
    });
});
//# sourceMappingURL=delimiter.spec.js.map