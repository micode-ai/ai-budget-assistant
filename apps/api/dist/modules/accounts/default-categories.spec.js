"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const default_categories_1 = require("./default-categories");
const category_catalog_1 = require("../../common/utils/category-catalog");
describe('default categories slot alignment', () => {
    const locales = ['en', 'de', 'es', 'fr', 'pl', 'ru', 'ua', 'be', 'nl', 'pt', 'br'];
    it.each(locales)('every %s name resolves to its own index', (locale) => {
        (0, default_categories_1.getDefaultCategories)(locale).forEach((c, i) => {
            const type = c.type ?? 'expense';
            expect((0, category_catalog_1.catalogKeyForName)(c.name, type)).toBe((0, category_catalog_1.catalogKeyForName)((0, default_categories_1.getDefaultCategories)('en')[i].name, type));
        });
    });
    it('all locales have the same length', () => {
        const lengths = new Set(locales.map((l) => (0, default_categories_1.getDefaultCategories)(l).length));
        expect(lengths.size).toBe(1);
    });
});
//# sourceMappingURL=default-categories.spec.js.map