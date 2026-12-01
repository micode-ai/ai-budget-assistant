"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveAppLocale = resolveAppLocale;
exports.resolveAcceptLanguage = resolveAcceptLanguage;
exports.toIntlLocale = toIntlLocale;
const INTL_LOCALES = {
    en: 'en-US',
    de: 'de-DE',
    es: 'es-ES',
    fr: 'fr-FR',
    pl: 'pl-PL',
    ru: 'ru-RU',
    ua: 'uk-UA',
    be: 'be-BY',
    nl: 'nl-NL',
    pt: 'pt-PT',
    br: 'pt-BR',
};
function resolveAppLocale(tag, supported) {
    if (!tag)
        return null;
    const parts = tag.trim().toLowerCase().replace(/_/g, '-').split('-');
    const base = parts[0];
    if (!base)
        return null;
    let candidate = base;
    if (base === 'pt')
        candidate = parts.length === 1 || parts[1] === 'br' ? 'br' : 'pt';
    else if (base === 'uk')
        candidate = 'ua';
    return supported.includes(candidate) ? candidate : null;
}
function resolveAcceptLanguage(header, supported) {
    if (!header)
        return null;
    for (const item of header.split(',')) {
        const hit = resolveAppLocale(item.split(';')[0], supported);
        if (hit)
            return hit;
    }
    return null;
}
function toIntlLocale(code) {
    return INTL_LOCALES[code] ?? 'en-US';
}
//# sourceMappingURL=app-locale.js.map