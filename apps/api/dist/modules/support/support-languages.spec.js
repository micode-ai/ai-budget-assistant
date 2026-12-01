"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const support_languages_1 = require("./support-languages");
describe('supportTargetLanguage', () => {
    it('maps br to Brazilian Portuguese', () => {
        expect((0, support_languages_1.supportTargetLanguage)('br')).toEqual({ iso: 'pt', name: 'Brazilian Portuguese' });
    });
    it('maps ua to Ukrainian (uk)', () => {
        expect((0, support_languages_1.supportTargetLanguage)('ua')).toEqual({ iso: 'uk', name: 'Ukrainian' });
    });
    it('maps pt to European Portuguese', () => {
        expect((0, support_languages_1.supportTargetLanguage)('pt')).toEqual({ iso: 'pt', name: 'European Portuguese' });
    });
    it('maps be to Belarusian', () => {
        expect((0, support_languages_1.supportTargetLanguage)('be')).toEqual({ iso: 'be', name: 'Belarusian' });
    });
    it('falls back to en for unknown', () => {
        expect((0, support_languages_1.supportTargetLanguage)('xx').iso).toBe('en');
    });
});
//# sourceMappingURL=support-languages.spec.js.map