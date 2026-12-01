"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MERCHANTS_DE = void 0;
exports.suggestCategoryFromMerchantDE = suggestCategoryFromMerchantDE;
exports.MERCHANTS_DE = [
    ['REWE', 'Groceries'],
    ['EDEKA', 'Groceries'],
    ['ALDI', 'Groceries'],
    ['LIDL', 'Groceries'],
    ['KAUFLAND', 'Groceries'],
    ['NETTO', 'Groceries'],
    ['PENNY', 'Groceries'],
    ['GLOBUS', 'Groceries'],
    ['TEGUT', 'Groceries'],
    ['MARKTKAUF', 'Groceries'],
    ['BILLA', 'Groceries'],
    ['HOFER', 'Groceries'],
    ['FLINK', 'Groceries'],
    ['DM', 'Health'],
    ['DM-DROGERIE', 'Health'],
    ['ROSSMANN', 'Health'],
    ['APOTHEKE', 'Health'],
    ['AMAZON', 'Shopping'],
    ['ZALANDO', 'Shopping'],
    ['IKEA', 'Shopping'],
    ['MEDIAMARKT', 'Shopping'],
    ['MEDIA MARKT', 'Shopping'],
    ['SATURN', 'Shopping'],
    ['TCHIBO', 'Shopping'],
    ['DECATHLON', 'Shopping'],
    ['PRIMARK', 'Shopping'],
    ['OBI', 'Shopping'],
    ['BAUHAUS', 'Shopping'],
    ['HORNBACH', 'Shopping'],
    ['TOOM', 'Shopping'],
    ['THALIA', 'Shopping'],
    ['DB VERTRIEB', 'Transport'],
    ['DEUTSCHE BAHN', 'Transport'],
    ['DB FERNVERKEHR', 'Transport'],
    ['BVG', 'Transport'],
    ['MVG', 'Transport'],
    ['HVV', 'Transport'],
    ['FLIXBUS', 'Transport'],
    ['ARAL', 'Transport'],
    ['SHELL', 'Transport'],
    ['ESSO', 'Transport'],
    ['TOTALENERGIES', 'Transport'],
    ['JET', 'Transport'],
    ['AVIA', 'Transport'],
    ['UBER', 'Transport'],
    ['BOLT', 'Transport'],
    ['FREENOW', 'Transport'],
    ['LIEFERANDO', 'Cafe & Restaurants'],
    ['WOLT', 'Cafe & Restaurants'],
    ['MCDONALDS', 'Cafe & Restaurants'],
    ["MCDONALD'S", 'Cafe & Restaurants'],
    ['BURGER KING', 'Cafe & Restaurants'],
    ['STARBUCKS', 'Cafe & Restaurants'],
    ['BACKWERK', 'Cafe & Restaurants'],
    ['NETFLIX', 'Subscriptions'],
    ['SPOTIFY', 'Subscriptions'],
    ['DISNEY PLUS', 'Subscriptions'],
    ['AUDIBLE', 'Subscriptions'],
];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = [...exports.MERCHANTS_DE]
    .sort((a, b) => b[0].length - a[0].length)
    .map(([key, category]) => [new RegExp(`(^|[^A-ZÄÖÜ0-9])${escape(key)}($|[^A-ZÄÖÜ0-9])`), category]);
function suggestCategoryFromMerchantDE(text) {
    if (!text)
        return undefined;
    const upper = text.toUpperCase();
    for (const [re, category] of PATTERNS) {
        if (re.test(upper))
            return category;
    }
    return undefined;
}
//# sourceMappingURL=merchants-de.js.map