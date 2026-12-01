"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const column_mapping_1 = require("./column-mapping");
const BASE = { date: 'Data', amount: 'Kwota', description: 'Opis' };
describe('columnMappingsEqual', () => {
    it('is true for two structurally identical mappings, even as different objects', () => {
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, { ...BASE })).toBe(true);
    });
    it('is false when the date column differs', () => {
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, { ...BASE, date: 'Datum' })).toBe(false);
    });
    it('is false when a single-column amount differs', () => {
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, { ...BASE, amount: 'Suma' })).toBe(false);
    });
    it('is false when one side is a single amount column and the other a debit/credit pair', () => {
        const split = { ...BASE, amount: { debit: 'Winien', credit: 'Ma' } };
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, split)).toBe(false);
        expect((0, column_mapping_1.columnMappingsEqual)(split, BASE)).toBe(false);
    });
    it('compares debit/credit pairs by value', () => {
        const a = { ...BASE, amount: { debit: 'Winien', credit: 'Ma' } };
        const b = { ...BASE, amount: { debit: 'Winien', credit: 'Ma' } };
        const c = { ...BASE, amount: { debit: 'Winien', credit: 'Inna' } };
        expect((0, column_mapping_1.columnMappingsEqual)(a, b)).toBe(true);
        expect((0, column_mapping_1.columnMappingsEqual)(a, c)).toBe(false);
    });
    it('treats an absent optional column and an explicit undefined as equal', () => {
        const withUndefinedCurrency = { ...BASE, currency: undefined };
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, withUndefinedCurrency)).toBe(true);
    });
    it('is false when an optional column is present on one side only', () => {
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, { ...BASE, currency: 'Waluta' })).toBe(false);
        expect((0, column_mapping_1.columnMappingsEqual)({ ...BASE, counterparty: 'Kontrahent' }, BASE)).toBe(false);
    });
    it('is true when both sides carry the same optional columns', () => {
        const withOptional = { ...BASE, currency: 'Waluta', counterparty: 'Kontrahent' };
        expect((0, column_mapping_1.columnMappingsEqual)(withOptional, { ...withOptional })).toBe(true);
    });
    it('is not fooled by key order (structural, not JSON-string comparison)', () => {
        const reordered = {
            description: BASE.description,
            date: BASE.date,
            amount: BASE.amount,
        };
        expect((0, column_mapping_1.columnMappingsEqual)(BASE, reordered)).toBe(true);
    });
});
//# sourceMappingURL=column-mapping.spec.js.map