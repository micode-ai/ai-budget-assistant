"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveWalletCurrencies = resolveWalletCurrencies;
function resolveWalletCurrencies(rows, currenciesWithMovements) {
    const resolved = new Map();
    const known = new Set();
    for (const row of rows) {
        known.add(row.currencyCode);
        if (row.isDeleted)
            continue;
        resolved.set(row.currencyCode, {
            currencyCode: row.currencyCode,
            initialAmount: row.initialAmount,
            derived: false,
        });
    }
    for (const code of currenciesWithMovements) {
        if (!code || !code.trim() || known.has(code))
            continue;
        resolved.set(code, { currencyCode: code, initialAmount: 0, derived: true });
    }
    return [...resolved.values()].sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));
}
//# sourceMappingURL=wallet-currencies.js.map