"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateInboundToken = generateInboundToken;
exports.inboundDedupKey = inboundDedupKey;
exports.sniffDocument = sniffDocument;
exports.textContentHash = textContentHash;
exports.looksLikeReceiptText = looksLikeReceiptText;
exports.senderDomain = senderDomain;
exports.tokenLogId = tokenLogId;
const crypto_1 = require("crypto");
const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';
function generateInboundToken() {
    const bytes = (0, crypto_1.randomBytes)(10);
    let bits = 0;
    let value = 0;
    let out = '';
    for (const byte of bytes) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += BASE32[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    return out;
}
function inboundDedupKey(messageIdHash, contentHash) {
    if (!contentHash)
        return messageIdHash;
    return (0, crypto_1.createHash)('sha256').update(`${messageIdHash}:${contentHash}`).digest('hex');
}
function sniffDocument(buf) {
    if (buf.length < 12)
        return null;
    if (buf.subarray(0, 5).toString('latin1') === '%PDF-')
        return { kind: 'pdf', mimeType: 'application/pdf' };
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
        return { kind: 'image', mimeType: 'image/jpeg' };
    if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return { kind: 'image', mimeType: 'image/png' };
    }
    if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
        return { kind: 'image', mimeType: 'image/webp' };
    }
    if (buf.subarray(4, 8).toString('latin1') === 'ftyp') {
        const brand = buf.subarray(8, 12).toString('latin1');
        if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) {
            return { kind: 'image', mimeType: 'image/heic' };
        }
    }
    return null;
}
function textContentHash(text) {
    return (0, crypto_1.createHash)('sha256').update(text.replace(/\s+/g, ' ').trim().toLowerCase()).digest('hex');
}
const AMOUNT_NEAR_CURRENCY = /(?:\d[\d\s.,]*\d|\d)\s*(?:pln|zł|zl|eur|€|usd|\$|gbp|£|uah|₴|грн)|(?:pln|zł|zl|eur|€|usd|\$|gbp|£|uah|₴|грн)\s*\d/i;
function looksLikeReceiptText(text) {
    return AMOUNT_NEAR_CURRENCY.test(text);
}
function senderDomain(fromAddress) {
    const at = fromAddress.lastIndexOf('@');
    const domain = (at >= 0 ? fromAddress.slice(at + 1) : '').toLowerCase().replace(/[^a-z0-9.-]/g, '');
    return domain.slice(0, 100) || 'unknown';
}
function tokenLogId(token) {
    return (0, crypto_1.createHash)('sha256').update(token).digest('hex').slice(0, 8);
}
//# sourceMappingURL=inbound-mail.util.js.map