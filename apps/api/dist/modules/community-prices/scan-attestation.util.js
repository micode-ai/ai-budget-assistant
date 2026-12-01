"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ATTESTED_NAME_MAX_LEN = exports.SCAN_ATTESTATION_MAX_LINES = exports.SCAN_ATTESTATION_TTL_MS = exports.SCAN_ATTESTATION_VERSION = exports.MIN_SALT_LENGTH = void 0;
exports.usableCommunitySalt = usableCommunitySalt;
exports.quantityMilli = quantityMilli;
exports.totalCents = totalCents;
exports.attestedUnitPrice = attestedUnitPrice;
exports.attestedLineHash = attestedLineHash;
exports.signScanAttestation = signScanAttestation;
exports.verifyScanAttestation = verifyScanAttestation;
exports.receiptContentKey = receiptContentKey;
const crypto_1 = require("crypto");
exports.MIN_SALT_LENGTH = 32;
function usableCommunitySalt(raw) {
    return typeof raw === 'string' && raw.length >= exports.MIN_SALT_LENGTH ? raw : null;
}
exports.SCAN_ATTESTATION_VERSION = 1;
exports.SCAN_ATTESTATION_TTL_MS = 24 * 60 * 60 * 1000;
exports.SCAN_ATTESTATION_MAX_LINES = 100;
exports.ATTESTED_NAME_MAX_LEN = 64;
function b64url(buf) {
    return buf.toString('base64url');
}
function attestKey(salt) {
    return (0, crypto_1.createHmac)('sha256', salt).update('cp-scan-attest-v1').digest();
}
function quantityMilli(quantity) {
    const q = Number(quantity);
    const m = Number.isFinite(q) && q > 0 ? Math.round(q * 1000) : 0;
    return m >= 1 ? m : 1000;
}
function totalCents(totalPrice) {
    return Math.round(Number(totalPrice) * 100);
}
function attestedUnitPrice(quantity, totalPrice) {
    return Math.round((totalCents(totalPrice) * 1000) / quantityMilli(quantity)) / 100;
}
function attestedLineHash(canonicalName, quantity, totalPrice) {
    return (0, crypto_1.createHash)('sha256')
        .update(`${canonicalName}|${quantityMilli(quantity)}|${totalCents(totalPrice)}`)
        .digest('hex')
        .slice(0, 16);
}
function signScanAttestation(salt, payload) {
    const json = Buffer.from(JSON.stringify(payload), 'utf8');
    const sig = (0, crypto_1.createHmac)('sha256', attestKey(salt)).update(json).digest();
    return `${b64url(json)}.${b64url(sig)}`;
}
function verifyScanAttestation(salt, token, expected) {
    if (!salt || !token || typeof token !== 'string' || token.length > 8192)
        return null;
    const parts = token.split('.');
    if (parts.length !== 2)
        return null;
    let json;
    let sig;
    try {
        json = Buffer.from(parts[0], 'base64url');
        sig = Buffer.from(parts[1], 'base64url');
    }
    catch {
        return null;
    }
    const want = (0, crypto_1.createHmac)('sha256', attestKey(salt)).update(json).digest();
    if (sig.length !== want.length || !(0, crypto_1.timingSafeEqual)(sig, want))
        return null;
    let p;
    try {
        p = JSON.parse(json.toString('utf8'));
    }
    catch {
        return null;
    }
    if (!p || p.v !== exports.SCAN_ATTESTATION_VERSION)
        return null;
    if (p.u !== expected.userId || p.a !== expected.accountId)
        return null;
    if (typeof p.iat !== 'number')
        return null;
    const age = expected.now.getTime() - p.iat;
    if (age < 0 || age > exports.SCAN_ATTESTATION_TTL_MS)
        return null;
    if (typeof p.m !== 'string' ||
        typeof p.c !== 'string' ||
        typeof p.d !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(p.d) ||
        typeof p.tot !== 'number' ||
        !Array.isArray(p.loc) ||
        p.loc.length !== 2 ||
        !p.loc.every((n) => typeof n === 'number' && Number.isFinite(n)) ||
        !Array.isArray(p.h) ||
        p.h.length === 0 ||
        p.h.length > exports.SCAN_ATTESTATION_MAX_LINES ||
        !p.h.every((h) => typeof h === 'string' && /^[0-9a-f]{16}$/.test(h))) {
        return null;
    }
    return p;
}
function receiptContentKey(salt, p) {
    const body = [p.m, p.d, p.t ?? '', String(p.tot), String(p.h.length)].join('|');
    return (0, crypto_1.createHmac)('sha256', attestKey(salt)).update(body).digest('hex');
}
//# sourceMappingURL=scan-attestation.util.js.map