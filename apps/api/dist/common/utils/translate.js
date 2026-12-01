"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.translateUncategorized = translateUncategorized;
exports.localizeStoryBlocks = localizeStoryBlocks;
const uncategorizedMap = {
    en: 'Uncategorized',
    ru: 'Без категории',
    ua: 'Без категорії',
    pl: 'Bez kategorii',
    es: 'Sin categoría',
    fr: 'Non catégorisé',
    de: 'Nicht kategorisiert',
    pt: 'Sem categoria',
    br: 'Sem categoria',
};
const totalMap = {
    en: 'Total',
    ru: 'Итого',
    ua: 'Всього',
    pl: 'Łącznie',
    es: 'Total',
    fr: 'Total',
    de: 'Gesamt',
    pt: 'Total',
    br: 'Total',
};
const otherMap = {
    en: 'Other',
    ru: 'Другое',
    ua: 'Інше',
    pl: 'Inne',
    es: 'Otros',
    fr: 'Autre',
    de: 'Sonstige',
    pt: 'Outros',
    br: 'Outros',
};
function translateUncategorized(language) {
    return (language && uncategorizedMap[language]) || uncategorizedMap.en;
}
function localizeStoryBlocks(blocks, language) {
    if (!language || language === 'en')
        return blocks;
    const replacements = {
        Uncategorized: uncategorizedMap[language] || 'Uncategorized',
        Total: totalMap[language] || 'Total',
        Other: otherMap[language] || 'Other',
    };
    const json = JSON.stringify(blocks);
    const localized = json.replace(/(?<="(?:label|name|title)"\s*:\s*")(?:Uncategorized|Total|Other)(?=")/g, (match) => replacements[match] || match);
    try {
        return JSON.parse(localized);
    }
    catch {
        return blocks;
    }
}
//# sourceMappingURL=translate.js.map