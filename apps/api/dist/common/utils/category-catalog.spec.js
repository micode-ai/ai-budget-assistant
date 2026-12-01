"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const default_categories_1 = require("../../modules/accounts/default-categories");
const deposit_category_1 = require("./deposit-category");
const category_catalog_1 = require("./category-catalog");
const LOCALES = ['en', 'de', 'es', 'fr', 'pl', 'ru', 'ua', 'be', 'nl', 'pt', 'br'];
const norm = (s) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
describe('category catalog', () => {
    it('every entry has all nine non-empty names', () => {
        for (const e of category_catalog_1.CATEGORY_CATALOG) {
            for (const l of LOCALES) {
                expect(typeof e.names[l]).toBe('string');
                expect(e.names[l].trim().length).toBeGreaterThan(0);
            }
        }
    });
    it('keys are unique per type', () => {
        const seen = new Set(category_catalog_1.CATEGORY_CATALOG.map((e) => `${e.type}:${e.key}`));
        expect(seen.size).toBe(category_catalog_1.CATEGORY_CATALOG.length);
    });
    it('no (type, normalized name) maps to two keys', () => {
        const seen = new Map();
        for (const e of category_catalog_1.CATEGORY_CATALOG) {
            for (const l of LOCALES) {
                const id = `${e.type}:${norm(e.names[l])}`;
                const prev = seen.get(id);
                if (prev !== undefined)
                    expect({ id, key: e.key }).toEqual({ id, key: prev });
                seen.set(id, e.key);
            }
        }
        for (const [id, key] of seen) {
            const [type, ...rest] = id.split(':');
            expect((0, category_catalog_1.catalogKeyForName)(rest.join(':'), type)).toBe(key);
        }
    });
    it('getDefaultCategories output is unchanged for every locale', () => {
        const snap = JSON.parse((0, fs_1.readFileSync)((0, path_1.join)(__dirname, 'category-catalog.snapshot.json'), 'utf8'));
        for (const l of LOCALES)
            expect((0, default_categories_1.getDefaultCategories)(l)).toEqual(snap[l]);
        expect((0, default_categories_1.getDefaultCategories)('xx')).toEqual(snap.en);
    });
    it('matches names to keys, scoped by type', () => {
        expect((0, category_catalog_1.catalogKeyForName)('Zakupy spożywcze', 'expense')).toBe('groceries');
        expect((0, category_catalog_1.catalogKeyForName)('Health & Fitness', 'expense')).toBe('health');
        expect((0, category_catalog_1.catalogKeyForName)(' groceries ', 'expense')).toBe('groceries');
        expect((0, category_catalog_1.catalogKeyForName)('Groceries', 'income')).toBeNull();
        expect((0, category_catalog_1.catalogKeyForName)('Gifts', 'income')).toBe('gifts');
        expect((0, category_catalog_1.catalogKeyForName)('Gifts', 'expense')).toBe('gifts');
        expect((0, category_catalog_1.catalogEntry)('gifts', 'income')).not.toBe((0, category_catalog_1.catalogEntry)('gifts', 'expense'));
        expect((0, category_catalog_1.catalogEntry)('gifts', 'income')?.type).toBe('income');
        expect((0, category_catalog_1.catalogEntry)('gifts', 'expense')?.type).toBe('expense');
    });
    it('catalogName falls back to en for an unknown locale and null for an unknown key', () => {
        expect((0, category_catalog_1.catalogName)('groceries', 'expense', 'pl')).toBe('Zakupy spożywcze');
        expect((0, category_catalog_1.catalogName)('groceries', 'expense', 'xx')).toBe('Groceries');
        expect((0, category_catalog_1.catalogName)('nope', 'expense', 'en')).toBeNull();
    });
    it('deposit names equal DEPOSIT_CATEGORY_NAMES and the deposit is not seeded', () => {
        const d = (0, category_catalog_1.catalogEntry)('deposit', 'expense');
        expect(d?.names).toEqual(deposit_category_1.DEPOSIT_CATEGORY_NAMES);
        expect(d?.seeded).toBe(false);
    });
    it('seeded flags: only the entries default-categories seeds today', () => {
        const seeded = category_catalog_1.CATEGORY_CATALOG.filter((e) => e.seeded).map((e) => `${e.type}:${e.key}`);
        expect(seeded).toHaveLength(17);
        for (const k of ['coffeeAndDrinks', 'personalCare'])
            expect((0, category_catalog_1.catalogEntry)(k, 'expense')?.seeded).toBe(false);
        for (const k of ['investments', 'gifts', 'otherIncome'])
            expect((0, category_catalog_1.catalogEntry)(k, 'income')?.seeded).toBe(false);
    });
});
//# sourceMappingURL=category-catalog.spec.js.map