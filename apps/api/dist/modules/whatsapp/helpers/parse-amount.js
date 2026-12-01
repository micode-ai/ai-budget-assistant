"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAmount = parseAmount;
const CURRENCY_SYMBOLS = {
    'R$': 'BRL',
    '₴': 'UAH',
    '$': 'USD',
    '€': 'EUR',
    'zł': 'PLN',
    '£': 'GBP',
    '₽': 'RUB',
};
function normalizeCode(raw) {
    const code = raw.toUpperCase();
    return code === 'REAIS' ? 'BRL' : code;
}
function parseAmount(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return null;
    for (const [symbol, code] of Object.entries(CURRENCY_SYMBOLS)) {
        if (trimmed.startsWith(symbol)) {
            const rest = trimmed.slice(symbol.length).trim();
            const match = rest.match(/^(\d+(?:[.,]\d+)?)\s*(.*)?$/);
            if (match) {
                const amount = parseFloat(match[1].replace(',', '.'));
                if (isNaN(amount) || amount <= 0)
                    return null;
                return {
                    amount,
                    currencyCode: code,
                    description: match[2]?.trim() || undefined,
                };
            }
        }
    }
    const symbolAfterMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s*(R\$|[₴$€£₽]|zł)\s*(.*)?$/);
    if (symbolAfterMatch) {
        const amount = parseFloat(symbolAfterMatch[1].replace(',', '.'));
        if (isNaN(amount) || amount <= 0)
            return null;
        const symbol = symbolAfterMatch[2];
        return {
            amount,
            currencyCode: CURRENCY_SYMBOLS[symbol],
            description: symbolAfterMatch[3]?.trim() || undefined,
        };
    }
    const codeMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s+(USD|EUR|PLN|GBP|UAH|RUB|BYN|CZK|SEK|NOK|DKK|HUF|RON|CHF|BRL|REAIS)\b\s*(.*)?$/i);
    if (codeMatch) {
        const amount = parseFloat(codeMatch[1].replace(',', '.'));
        if (isNaN(amount) || amount <= 0)
            return null;
        return {
            amount,
            currencyCode: normalizeCode(codeMatch[2]),
            description: codeMatch[3]?.trim() || undefined,
        };
    }
    const simpleMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s*(.*)?$/);
    if (simpleMatch) {
        const amount = parseFloat(simpleMatch[1].replace(',', '.'));
        if (isNaN(amount) || amount <= 0)
            return null;
        return {
            amount,
            description: simpleMatch[2]?.trim() || undefined,
        };
    }
    return null;
}
//# sourceMappingURL=parse-amount.js.map