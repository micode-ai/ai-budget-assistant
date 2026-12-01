"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.supportTargetLanguage = supportTargetLanguage;
const SUPPORT_LANGUAGES = {
    en: { iso: 'en', name: 'English' },
    de: { iso: 'de', name: 'German' },
    es: { iso: 'es', name: 'Spanish' },
    fr: { iso: 'fr', name: 'French' },
    pl: { iso: 'pl', name: 'Polish' },
    ru: { iso: 'ru', name: 'Russian' },
    ua: { iso: 'uk', name: 'Ukrainian' },
    be: { iso: 'be', name: 'Belarusian' },
    nl: { iso: 'nl', name: 'Dutch' },
    pt: { iso: 'pt', name: 'European Portuguese' },
    br: { iso: 'pt', name: 'Brazilian Portuguese' },
};
function supportTargetLanguage(appLocale) {
    return SUPPORT_LANGUAGES[appLocale] ?? SUPPORT_LANGUAGES.en;
}
//# sourceMappingURL=support-languages.js.map