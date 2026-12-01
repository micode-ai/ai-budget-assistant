"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const help_search_util_1 = require("./help-search.util");
const helpIndex = require("./help-index.json");
const index = helpIndex;
describe('help-search.util', () => {
    it('tokenizes with diacritics folded and short words dropped', () => {
        expect((0, help_search_util_1.tokenize)('Jak zmienić walutę?')).toEqual(['jak', 'zmienic', 'walute']);
        expect((0, help_search_util_1.tokenize)('a to')).toEqual([]);
    });
    it('returns [] for an empty or too-short query', () => {
        expect((0, help_search_util_1.searchHelp)(index, '', 'en')).toEqual([]);
        expect((0, help_search_util_1.searchHelp)(index, 'a b', 'en')).toEqual([]);
    });
    it('finds the receipt split article in English', () => {
        const r = (0, help_search_util_1.searchHelp)(index, 'split receipt with friends', 'en');
        expect(r.length).toBeGreaterThan(0);
        expect(r.map((m) => m.sectionId)).toContain('42-receipt-split');
        expect(r[0].deepLink).toMatch(/^\/help\/\d\d-/);
        expect(r[0].excerpt.length).toBeLessThanOrEqual(701);
    });
    it.each([
        ['ru', 'как разделить чек между друзьями', '42-receipt-split'],
        ['pl', 'jak podzielić rachunek', '42-receipt-split'],
        ['de', 'Inflation Shield auf Vorrat kaufen', '40-inflation-shield'],
        ['es', 'escudo de inflación comprar por adelantado', '40-inflation-shield'],
    ])('matches in %s', (lang, query, sectionId) => {
        const r = (0, help_search_util_1.searchHelp)(index, query, lang, 5);
        expect(r.map((m) => m.sectionId)).toContain(sectionId);
    });
    it('falls back to English when the language has no match, and for unknown languages', () => {
        const fallback = (0, help_search_util_1.searchHelp)(index, 'inflation shield', 'xx');
        expect(fallback.length).toBeGreaterThan(0);
    });
    it('returns nothing for gibberish', () => {
        expect((0, help_search_util_1.searchHelp)(index, 'zzqqxxyy wwvvuu', 'en')).toEqual([]);
    });
    it('splits every language into heading chunks, with no stray carriage returns', () => {
        for (const lang of Object.keys(index)) {
            const settings = index[lang].find((s) => s.id === '11-settings');
            expect(settings).toBeDefined();
            expect(settings.chunks.length).toBeGreaterThan(5);
            expect(settings.chunks.some((c) => c.heading.length > 0)).toBe(true);
            for (const c of settings.chunks) {
                expect(c.heading).not.toMatch(/[\r#]/);
                expect(c.text).not.toMatch(/\r/);
            }
        }
    });
    it('returns the matching heading chunk, not the article intro', () => {
        const r = (0, help_search_util_1.searchHelp)(index, 'change email address', 'en', 5);
        const settings = r.find((m) => m.sectionId === '11-settings');
        expect(settings).toBeDefined();
        expect(settings.heading).toBe('Change email address');
    });
    it('respects the limit and never repeats a section', () => {
        const r = (0, help_search_util_1.searchHelp)(index, 'budget expense category', 'en', 3);
        expect(r.length).toBeLessThanOrEqual(3);
        expect(new Set(r.map((m) => m.sectionId)).size).toBe(r.length);
    });
});
//# sourceMappingURL=help-search.util.spec.js.map