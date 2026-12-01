"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = require("crypto");
const verify_signature_1 = require("./verify-signature");
const SECRET = 'test_app_secret';
const RAW = Buffer.from('{"foo":"bar"}', 'utf-8');
const VALID_SIG = 'sha256=' + (0, crypto_1.createHmac)('sha256', SECRET).update(RAW).digest('hex');
describe('verifySignature', () => {
    it('accepts a valid signature', () => {
        expect((0, verify_signature_1.verifySignature)(RAW, VALID_SIG, SECRET)).toBe(true);
    });
    it('rejects a tampered body', () => {
        const tampered = Buffer.from('{"foo":"baz"}', 'utf-8');
        expect((0, verify_signature_1.verifySignature)(tampered, VALID_SIG, SECRET)).toBe(false);
    });
    it('rejects a malformed header (no sha256= prefix)', () => {
        const noPrefix = VALID_SIG.replace('sha256=', '');
        expect((0, verify_signature_1.verifySignature)(RAW, noPrefix, SECRET)).toBe(false);
    });
    it('rejects an empty or missing signature header', () => {
        expect((0, verify_signature_1.verifySignature)(RAW, '', SECRET)).toBe(false);
        expect((0, verify_signature_1.verifySignature)(RAW, undefined, SECRET)).toBe(false);
    });
    it('rejects a signature signed with a different secret', () => {
        const wrongSig = 'sha256=' + (0, crypto_1.createHmac)('sha256', 'wrong_secret').update(RAW).digest('hex');
        expect((0, verify_signature_1.verifySignature)(RAW, wrongSig, SECRET)).toBe(false);
    });
});
//# sourceMappingURL=verify-signature.spec.js.map