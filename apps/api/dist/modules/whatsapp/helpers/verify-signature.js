"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifySignature = verifySignature;
const crypto_1 = require("crypto");
function verifySignature(rawBody, signatureHeader, appSecret) {
    if (!appSecret)
        return false;
    if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
        return false;
    }
    const expected = (0, crypto_1.createHmac)('sha256', appSecret).update(rawBody).digest('hex');
    const actualHex = signatureHeader.slice('sha256='.length);
    if (expected.length !== actualHex.length)
        return false;
    try {
        return (0, crypto_1.timingSafeEqual)(Buffer.from(expected, 'hex'), Buffer.from(actualHex, 'hex'));
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=verify-signature.js.map