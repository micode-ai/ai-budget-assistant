"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.promoKey = promoKey;
exports.isPromoConfirmed = isPromoConfirmed;
const crypto_1 = require("crypto");
const ymd = (d) => (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10);
function promoKey(p) {
    const parts = [
        p.chain,
        p.canonicalName,
        Number(p.promoPrice.toString()).toFixed(2),
        p.currencyCode,
        ymd(p.validFrom),
        ymd(p.validTo),
    ];
    return (0, crypto_1.createHash)('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
}
function isPromoConfirmed(rows, k, minTrusted) {
    if (rows.some((r) => r.isAdmin))
        return true;
    const contributors = new Map();
    for (const r of rows)
        contributors.set(r.contributorKey, (contributors.get(r.contributorKey) ?? false) || r.trusted);
    const trusted = [...contributors.values()].filter(Boolean).length;
    return contributors.size >= k && trusted >= minTrusted;
}
//# sourceMappingURL=community-promo.util.js.map