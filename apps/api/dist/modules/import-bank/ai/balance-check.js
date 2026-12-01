"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findStatementBalances = findStatementBalances;
exports.reconcile = reconcile;
const OPENING = /(saldo\s+pocz[aą]tkowe|opening\s+balance|anfangssaldo|saldo\s+inicial|solde\s+initial)[^\d\n-]{0,20}(-?[\d\s.,]+)/gi;
const CLOSING = /(saldo\s+ko[nń]cowe|closing\s+balance|endsaldo|saldo\s+final|solde\s+final)[^\d\n-]{0,20}(-?[\d\s.,]+)/gi;
function parseMoney(raw) {
    const cleaned = raw.replace(/\s| /g, '');
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    let normalized;
    if (lastComma !== -1 && lastDot !== -1) {
        normalized =
            lastComma > lastDot
                ? cleaned.replace(/\./g, '').replace(',', '.')
                : cleaned.replace(/,/g, '');
    }
    else if (lastComma !== -1 || lastDot !== -1) {
        const sep = lastComma !== -1 ? ',' : '.';
        const lastIndex = lastComma !== -1 ? lastComma : lastDot;
        const occurrences = cleaned.split(sep).length - 1;
        const digitsAfter = cleaned.length - lastIndex - 1;
        const isThousands = occurrences > 1 || digitsAfter === 3;
        normalized = isThousands ? cleaned.split(sep).join('') : cleaned.replace(sep, '.');
    }
    else {
        normalized = cleaned;
    }
    const value = Number.parseFloat(normalized);
    return Number.isFinite(value) ? value : NaN;
}
function findStatementBalances(text) {
    const openingMatches = [...text.matchAll(OPENING)];
    const closingMatches = [...text.matchAll(CLOSING)];
    if (openingMatches.length === 0 || closingMatches.length === 0)
        return null;
    const o = parseMoney(openingMatches[0][2]);
    const c = parseMoney(closingMatches[closingMatches.length - 1][2]);
    if (Number.isNaN(o) || Number.isNaN(c))
        return null;
    return { opening: o, closing: c };
}
function reconcile(rows, balances) {
    if (!balances)
        return 'no_balance';
    const sum = rows.reduce((acc, r) => acc + r.amount, 0);
    const expected = balances.closing - balances.opening;
    return Math.abs(sum - expected) <= 0.01 ? undefined : 'balance_mismatch';
}
//# sourceMappingURL=balance-check.js.map