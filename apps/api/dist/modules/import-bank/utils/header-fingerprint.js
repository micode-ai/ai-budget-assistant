"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.headerFingerprint = headerFingerprint;
const crypto_1 = require("crypto");
function headerFingerprint(headers) {
    const normalized = headers
        .map((h) => h.trim().toLowerCase().replace(/\s+/g, ' '))
        .filter((h) => h.length > 0)
        .sort();
    return (0, crypto_1.createHash)('sha256').update(normalized.join('|')).digest('hex');
}
//# sourceMappingURL=header-fingerprint.js.map