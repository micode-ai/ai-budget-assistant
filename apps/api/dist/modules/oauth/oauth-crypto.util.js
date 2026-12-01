"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateToken = generateToken;
exports.generateClientId = generateClientId;
exports.sha256Hex = sha256Hex;
exports.safeEqual = safeEqual;
exports.verifyPkceS256 = verifyPkceS256;
const crypto_1 = require("crypto");
function generateToken(prefix) {
    return `${prefix}${(0, crypto_1.randomBytes)(32).toString('base64url')}`;
}
function generateClientId() {
    return `aba_ci_${(0, crypto_1.randomBytes)(16).toString('base64url')}`;
}
function sha256Hex(v) {
    return (0, crypto_1.createHash)('sha256').update(v).digest('hex');
}
function safeEqual(a, b) {
    const ba = Buffer.from(a, 'utf8');
    const bb = Buffer.from(b, 'utf8');
    if (ba.length !== bb.length)
        return false;
    return (0, crypto_1.timingSafeEqual)(ba, bb);
}
const VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/;
function verifyPkceS256(verifier, challenge) {
    if (typeof verifier !== 'string' || typeof challenge !== 'string')
        return false;
    if (!VERIFIER_PATTERN.test(verifier))
        return false;
    const computed = (0, crypto_1.createHash)('sha256').update(verifier).digest('base64url');
    return safeEqual(computed, challenge);
}
//# sourceMappingURL=oauth-crypto.util.js.map