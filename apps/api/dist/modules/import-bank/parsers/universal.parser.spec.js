"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const universal_parser_1 = require("./universal.parser");
describe('UniversalParser', () => {
    const parser = new universal_parser_1.UniversalParser();
    it('detect() always returns false (never auto-selected)', () => {
        expect(parser.detect(['anything', 'goes'], [])).toBe(false);
    });
    it('parses with single-amount-column mapping', () => {
        const text = 'Data;Kwota;Opis\n15.01.2026;1500,00;Wynagrodzenie\n16.01.2026;-87,45;Sklep';
        const { rows } = parser.parse(text, {
            columnMapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
            amountFormat: 'polish',
            dateFormat: 'DD.MM.YYYY',
        });
        expect(rows).toHaveLength(2);
        expect(rows[0].kind).toBe('income');
        expect(rows[1].kind).toBe('expense');
    });
    it('parses with debit/credit pair mapping', () => {
        const text = 'Data;Obc;Uzn;Opis\n15.01.2026;;1500,00;Wpływ\n16.01.2026;87,45;;Wydatek';
        const { rows } = parser.parse(text, {
            columnMapping: { date: 'Data', amount: { debit: 'Obc', credit: 'Uzn' }, description: 'Opis' },
            dateFormat: 'DD.MM.YYYY',
        });
        expect(rows).toHaveLength(2);
        expect(rows[0].kind).toBe('income');
        expect(rows[1].kind).toBe('expense');
        expect(rows[1].amount).toBe(87.45);
    });
    it('throws when columnMapping is missing', () => {
        expect(() => parser.parse('a;b\n1;2')).toThrow(/columnMapping/);
    });
    it('stamps rows with defaultCurrency when the mapping has no currency column', () => {
        const text = 'Data;Kwota;Opis\n15.01.2026;1500,00;Wynagrodzenie';
        const { rows } = parser.parse(text, {
            columnMapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
            amountFormat: 'polish',
            dateFormat: 'DD.MM.YYYY',
            defaultCurrency: 'EUR',
        });
        expect(rows[0].currencyCode).toBe('EUR');
    });
    it('falls back to PLN when defaultCurrency is omitted (pre-existing behaviour, unchanged)', () => {
        const text = 'Data;Kwota;Opis\n15.01.2026;1500,00;Wynagrodzenie';
        const { rows } = parser.parse(text, {
            columnMapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
            amountFormat: 'polish',
            dateFormat: 'DD.MM.YYYY',
        });
        expect(rows[0].currencyCode).toBe('PLN');
    });
    it('a mapped currency column still wins over defaultCurrency', () => {
        const text = 'Data;Kwota;Waluta;Opis\n15.01.2026;1500,00;USD;Wynagrodzenie';
        const { rows } = parser.parse(text, {
            columnMapping: { date: 'Data', amount: 'Kwota', currency: 'Waluta', description: 'Opis' },
            amountFormat: 'polish',
            dateFormat: 'DD.MM.YYYY',
            defaultCurrency: 'EUR',
        });
        expect(rows[0].currencyCode).toBe('USD');
    });
});
//# sourceMappingURL=universal.parser.spec.js.map