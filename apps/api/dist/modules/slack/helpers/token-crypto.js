"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.encryptToken = encryptToken;
exports.decryptToken = decryptToken;
const crypto_1 = require("crypto");
const ALGO = 'aes-256-gcm';
const IV_LEN = 12;
function parseKey(key) {
    let buf;
    if (/^[0-9a-fA-F]{64}$/.test(key))
        buf = Buffer.from(key, 'hex');
    else
        buf = Buffer.from(key, 'base64');
    if (buf.length !== 32) {
        throw new Error('SLACK_TOKEN_ENC_KEY must be 32 bytes (64 hex chars or base64)');
    }
    return buf;
}
function encryptToken(plain, key) {
    const iv = (0, crypto_1.randomBytes)(IV_LEN);
    const cipher = (0, crypto_1.createCipheriv)(ALGO, parseKey(key), iv);
    const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join(':');
}
function decryptToken(enc, key) {
    try {
        const [ivB64, tagB64, dataB64] = enc.split(':');
        if (!ivB64 || !tagB64 || !dataB64)
            return '';
        const decipher = (0, crypto_1.createDecipheriv)(ALGO, parseKey(key), Buffer.from(ivB64, 'base64'));
        decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
        const dec = Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]);
        return dec.toString('utf8');
    }
    catch {
        return '';
    }
}
//# sourceMappingURL=token-crypto.js.map