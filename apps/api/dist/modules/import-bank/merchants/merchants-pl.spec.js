"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const merchants_pl_1 = require("./merchants-pl");
describe('suggestCategoryFromMerchantPL', () => {
    it('returns category for known PL merchant', () => {
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('BIEDRONKA 5234 WARSZAWA')).toBe('Groceries');
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('ZABKA Z1234')).toBe('Groceries');
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('ALLEGRO.PL')).toBe('Shopping');
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('ORLEN STACJA 412')).toBe('Transport');
    });
    it('returns undefined for unknown merchant', () => {
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('NIEZNANY SKLEP XYZ')).toBeUndefined();
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('')).toBeUndefined();
    });
    it('is case-insensitive', () => {
        expect((0, merchants_pl_1.suggestCategoryFromMerchantPL)('biedronka warszawa')).toBe('Groceries');
    });
});
describe('normalizeMerchantPL', () => {
    it('collapses store-variant names to the canonical brand', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)('BIEDRONKA 1234 WARSZAWA')).toBe('Biedronka');
        expect((0, merchants_pl_1.normalizeMerchantPL)('BIEDRONKA 5678 KRAKOW')).toBe('Biedronka');
    });
    it('matches case-insensitively and handles diacritic brands', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)('zabka z5351')).toBe('Żabka');
        expect((0, merchants_pl_1.normalizeMerchantPL)('ŻABKA NANO 99')).toBe('Żabka');
    });
    it('handles multi-word brand keys', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)('PŁATNOŚĆ MEDIA MARKT GALERIA')).toBe('Media Markt');
    });
    it('returns the original name unchanged for unknown merchants', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)('Sklep U Janka')).toBe('Sklep U Janka');
    });
    it('passes through undefined', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)(undefined)).toBeUndefined();
    });
    it('is idempotent on an already-canonical name', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)('Biedronka')).toBe('Biedronka');
    });
    it('does not normalize the accounting term "netto" to a brand', () => {
        expect((0, merchants_pl_1.normalizeMerchantPL)('PRZELEW KWOTA NETTO 100 PLN')).toBe('PRZELEW KWOTA NETTO 100 PLN');
    });
});
//# sourceMappingURL=merchants-pl.spec.js.map