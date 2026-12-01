"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifySlackSignature = verifySlackSignature;
const crypto_1 = require("crypto");
const MAX_SKEW_SECONDS = 60 * 5;
function verifySlackSignature(rawBody, timestamp, signatureHeader, signingSecret) {
    if (!signingSecret)
        return false;
    if (!timestamp || !signatureHeader || !signatureHeader.startsWith('v0=')) {
        return false;
    }
    const ts = Number(timestamp);
    if (!Number.isFinite(ts))
        return false;
    if (Math.abs(Math.floor(Date.now() / 1000) - ts) > MAX_SKEW_SECONDS)
        return false;
    const base = `v0:${timestamp}:${rawBody.toString('utf8')}`;
    const expectedHex = (0, crypto_1.createHmac)('sha256', signingSecret).update(base).digest('hex');
    const actualHex = signatureHeader.slice('v0='.length);
    if (expectedHex.length !== actualHex.length)
        return false;
    try {
        return (0, crypto_1.timingSafeEqual)(Buffer.from(expectedHex, 'hex'), Buffer.from(actualHex, 'hex'));
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=verify-signature.js.map