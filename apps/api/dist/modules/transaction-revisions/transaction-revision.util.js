"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TIER1_ENCRYPTED_FIELDS = exports.TRACKED_FIELDS = void 0;
exports.diffTransaction = diffTransaction;
exports.TRACKED_FIELDS = [
    'amount',
    'currencyCode',
    'categoryId',
    'description',
    'merchant',
    'date',
];
exports.TIER1_ENCRYPTED_FIELDS = new Set(['description', 'merchant']);
function norm(v) {
    if (v === undefined || v === null)
        return null;
    if (v instanceof Date)
        return v.toISOString().slice(0, 10);
    if (typeof v === 'object') {
        const n = Number(String(v));
        return Number.isNaN(n) ? String(v) : n;
    }
    return v;
}
function diffTransaction(before, after, opts = {}) {
    if (before.encryptedPayload || after.encryptedPayload)
        return null;
    const changes = {};
    for (const f of exports.TRACKED_FIELDS) {
        if (opts.textEncrypted && exports.TIER1_ENCRYPTED_FIELDS.has(f))
            continue;
        const a = norm(before[f]);
        const b = norm(after[f]);
        if (a !== b)
            changes[f] = { from: a, to: b };
    }
    return Object.keys(changes).length ? changes : null;
}
//# sourceMappingURL=transaction-revision.util.js.map