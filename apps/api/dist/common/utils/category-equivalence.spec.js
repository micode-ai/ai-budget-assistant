"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const category_equivalence_1 = require("./category-equivalence");
const cat = (name) => ({ id: `id-${name}`, name });
describe('normalizeCategoryName', () => {
    it('trims, collapses spaces and lower-cases', () => {
        expect((0, category_equivalence_1.normalizeCategoryName)('  Zakupy   SPOŻYWCZE ')).toBe('zakupy spożywcze');
    });
    it('normalizes to NFC', () => {
        expect((0, category_equivalence_1.normalizeCategoryName)('Spȯżywcze')).toBe((0, category_equivalence_1.normalizeCategoryName)('Spȯżywcze'.normalize('NFC')));
        expect((0, category_equivalence_1.normalizeCategoryName)('é')).toBe('é');
    });
});
describe('findEquivalentCategory', () => {
    it('matches a translated default name', () => {
        const groceries = cat('Groceries');
        expect((0, category_equivalence_1.findEquivalentCategory)('Zakupy spożywcze', [cat('Transport'), groceries])).toBe(groceries);
        expect((0, category_equivalence_1.findEquivalentCategory)('Продукты', [groceries])).toBe(groceries);
    });
    it('matches deposit names across languages', () => {
        const kaucja = cat('Kaucja');
        expect((0, category_equivalence_1.findEquivalentCategory)('Deposit', [kaucja])).toBe(kaucja);
        expect((0, category_equivalence_1.findEquivalentCategory)('Залог за тару', [kaucja])).toBe(kaucja);
    });
    it('matches ignoring case and surrounding spaces', () => {
        const groceries = cat('Groceries');
        expect((0, category_equivalence_1.findEquivalentCategory)(' groceries ', [groceries])).toBe(groceries);
    });
    it('matches equal custom names', () => {
        const c = cat('Hobby');
        expect((0, category_equivalence_1.findEquivalentCategory)('hobby', [c])).toBe(c);
    });
    it('never matches by substring', () => {
        expect((0, category_equivalence_1.findEquivalentCategory)('Car', [cat('Car wash')])).toBeNull();
        expect((0, category_equivalence_1.findEquivalentCategory)('Dom', [cat('Domestic')])).toBeNull();
    });
    it('does not treat semantic overlap as equivalence', () => {
        expect((0, category_equivalence_1.findEquivalentCategory)('Pieczywo', [cat('Groceries')])).toBeNull();
    });
    it('returns null for an empty candidate', () => {
        expect((0, category_equivalence_1.findEquivalentCategory)('  ', [cat('Groceries')])).toBeNull();
    });
});
//# sourceMappingURL=category-equivalence.spec.js.map