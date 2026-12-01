"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_locale_1 = require("./app-locale");
const S = ['en', 'pt', 'br', 'ua', 'nl'];
describe('resolveAppLocale', () => {
    it.each([
        ['pt-BR', 'br'],
        ['pt_br', 'br'],
        ['pt', 'br'],
        ['pt-PT', 'pt'],
        ['pt-AO', 'pt'],
        ['uk', 'ua'],
        ['nl-BE', 'nl'],
        ['EN-us', 'en'],
        ['xx', null],
        ['', null],
    ])('%s -> %s', (tag, expected) => {
        expect((0, app_locale_1.resolveAppLocale)(tag, S)).toBe(expected);
    });
    it('returns null for undefined/null', () => {
        expect((0, app_locale_1.resolveAppLocale)(undefined, S)).toBeNull();
        expect((0, app_locale_1.resolveAppLocale)(null, S)).toBeNull();
    });
    it('returns null when the mapped code is not supported', () => {
        expect((0, app_locale_1.resolveAppLocale)('pt-BR', ['en'])).toBeNull();
    });
});
describe('resolveAcceptLanguage', () => {
    it('takes the first hit in order', () => {
        expect((0, app_locale_1.resolveAcceptLanguage)('pt-BR,pt;q=0.9,en;q=0.8', S)).toBe('br');
        expect((0, app_locale_1.resolveAcceptLanguage)('fr-FR,pt-PT;q=0.5', S)).toBe('pt');
    });
    it('returns null for empty or unmatched', () => {
        expect((0, app_locale_1.resolveAcceptLanguage)(undefined, S)).toBeNull();
        expect((0, app_locale_1.resolveAcceptLanguage)('fr-FR,de', S)).toBeNull();
    });
});
describe('toIntlLocale', () => {
    it('maps codes', () => {
        expect((0, app_locale_1.toIntlLocale)('br')).toBe('pt-BR');
        expect((0, app_locale_1.toIntlLocale)('pt')).toBe('pt-PT');
        expect((0, app_locale_1.toIntlLocale)('ua')).toBe('uk-UA');
        expect((0, app_locale_1.toIntlLocale)('zz')).toBe('en-US');
    });
});
//# sourceMappingURL=app-locale.spec.js.map