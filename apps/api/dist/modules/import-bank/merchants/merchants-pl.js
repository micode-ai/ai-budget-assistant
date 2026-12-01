"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MERCHANT_CANONICAL_PL = exports.MERCHANTS_PL = void 0;
exports.suggestCategoryFromMerchantPL = suggestCategoryFromMerchantPL;
exports.normalizeMerchantPL = normalizeMerchantPL;
exports.MERCHANTS_PL = {
    BIEDRONKA: 'Groceries',
    ZABKA: 'Groceries',
    ŻABKA: 'Groceries',
    LIDL: 'Groceries',
    KAUFLAND: 'Groceries',
    CARREFOUR: 'Groceries',
    AUCHAN: 'Groceries',
    TESCO: 'Groceries',
    NETTO: 'Groceries',
    STOKROTKA: 'Groceries',
    DINO: 'Groceries',
    ALDI: 'Groceries',
    ROSSMANN: 'Health',
    HEBE: 'Health',
    SUPERPHARM: 'Health',
    APTEKA: 'Health',
    ALLEGRO: 'Shopping',
    EMPIK: 'Shopping',
    'MEDIA MARKT': 'Shopping',
    MEDIAMARKT: 'Shopping',
    'RTV EURO': 'Shopping',
    IKEA: 'Shopping',
    ZARA: 'Shopping',
    HM: 'Shopping',
    RESERVED: 'Shopping',
    CCC: 'Shopping',
    ORLEN: 'Transport',
    BP: 'Transport',
    LOTOS: 'Transport',
    SHELL: 'Transport',
    CIRCLE: 'Transport',
    UBER: 'Transport',
    BOLT: 'Transport',
    FREENOW: 'Transport',
    PKP: 'Transport',
    'PYSZNE.PL': 'Cafe & Restaurants',
    GLOVO: 'Cafe & Restaurants',
    WOLT: 'Cafe & Restaurants',
    MCDONALD: 'Cafe & Restaurants',
    KFC: 'Cafe & Restaurants',
    STARBUCKS: 'Cafe & Restaurants',
    NETFLIX: 'Subscriptions',
    SPOTIFY: 'Subscriptions',
    HBO: 'Subscriptions',
    DISNEY: 'Subscriptions',
    APPLE: 'Subscriptions',
    GOOGLE: 'Subscriptions',
    TOPUP: 'Income',
    'TOP-UP': 'Income',
    CASHBACK: 'Income',
    REFUND: 'Income',
    EXCHANGE: 'Currency Exchange',
    REVOLUT: 'Transfers',
};
function suggestCategoryFromMerchantPL(merchant) {
    if (!merchant)
        return undefined;
    const upper = merchant.toUpperCase();
    for (const key of Object.keys(exports.MERCHANTS_PL)) {
        if (upper.includes(key))
            return exports.MERCHANTS_PL[key];
    }
    return undefined;
}
exports.MERCHANT_CANONICAL_PL = {
    BIEDRONKA: 'Biedronka',
    ŻABKA: 'Żabka',
    ZABKA: 'Żabka',
    LIDL: 'Lidl',
    KAUFLAND: 'Kaufland',
    CARREFOUR: 'Carrefour',
    AUCHAN: 'Auchan',
    TESCO: 'Tesco',
    STOKROTKA: 'Stokrotka',
    DINO: 'Dino',
    ALDI: 'Aldi',
    ROSSMANN: 'Rossmann',
    HEBE: 'Hebe',
    SUPERPHARM: 'Super-Pharm',
    ALLEGRO: 'Allegro',
    EMPIK: 'Empik',
    'MEDIA MARKT': 'Media Markt',
    MEDIAMARKT: 'Media Markt',
    'RTV EURO': 'RTV Euro AGD',
    IKEA: 'IKEA',
    ZARA: 'Zara',
    RESERVED: 'Reserved',
    CCC: 'CCC',
    ORLEN: 'Orlen',
    LOTOS: 'Lotos',
    SHELL: 'Shell',
    CIRCLE: 'Circle K',
    UBER: 'Uber',
    BOLT: 'Bolt',
    FREENOW: 'FreeNow',
    'PYSZNE.PL': 'Pyszne.pl',
    GLOVO: 'Glovo',
    WOLT: 'Wolt',
    MCDONALD: "McDonald's",
    KFC: 'KFC',
    STARBUCKS: 'Starbucks',
    NETFLIX: 'Netflix',
    SPOTIFY: 'Spotify',
    DISNEY: 'Disney+',
};
const CANONICAL_KEYS_BY_LENGTH = Object.keys(exports.MERCHANT_CANONICAL_PL).sort((a, b) => b.length - a.length);
function normalizeMerchantPL(name) {
    if (!name)
        return name;
    const upper = name.toUpperCase();
    for (const key of CANONICAL_KEYS_BY_LENGTH) {
        if (upper.includes(key))
            return exports.MERCHANT_CANONICAL_PL[key];
    }
    return name;
}
//# sourceMappingURL=merchants-pl.js.map