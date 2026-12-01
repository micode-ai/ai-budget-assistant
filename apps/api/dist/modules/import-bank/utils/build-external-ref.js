"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildExternalRef = buildExternalRef;
exports.disambiguateRepeatedRefs = disambiguateRepeatedRefs;
const crypto_1 = require("crypto");
function buildExternalRef(bankId, row) {
    const cents = Math.round((row.kind === 'expense' ? -1 : 1) * row.amount * 100);
    const normalized = (row.description || '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ');
    const stripped = normalized.normalize('NFD').replace(/[̀-ͯ]/g, '');
    const hash = (0, crypto_1.createHash)('sha256').update(stripped).digest('hex').slice(0, 8);
    return `bank:${bankId}:${row.date}:${cents}:${hash}`;
}
function disambiguateRepeatedRefs(rows) {
    const seen = new Map();
    for (const row of [...rows].sort((a, b) => a.idx - b.idx)) {
        const n = (seen.get(row.externalRef) ?? 0) + 1;
        seen.set(row.externalRef, n);
        if (n > 1)
            row.externalRef = `${row.externalRef}#${n}`;
    }
    return rows;
}
//# sourceMappingURL=build-external-ref.js.map