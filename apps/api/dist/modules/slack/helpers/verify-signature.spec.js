"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = require("crypto");
const verify_signature_1 = require("./verify-signature");
const SECRET = 'test_signing_secret';
function sign(timestamp, body) {
    const base = `v0:${timestamp}:${body}`;
    return 'v0=' + (0, crypto_1.createHmac)('sha256', SECRET).update(base).digest('hex');
}
describe('verifySlackSignature', () => {
    const body = '{"type":"event_callback"}';
    const now = () => Math.floor(Date.now() / 1000);
    it('accepts a valid, fresh signature', () => {
        const ts = String(now());
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), ts, sign(ts, body), SECRET)).toBe(true);
    });
    it('rejects a tampered body', () => {
        const ts = String(now());
        const sig = sign(ts, body);
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body + 'x'), ts, sig, SECRET)).toBe(false);
    });
    it('rejects a stale timestamp (> 5 min old)', () => {
        const ts = String(now() - 60 * 6);
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), ts, sign(ts, body), SECRET)).toBe(false);
    });
    it('rejects missing/garbage header', () => {
        const ts = String(now());
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), ts, undefined, SECRET)).toBe(false);
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), ts, 'garbage', SECRET)).toBe(false);
    });
    it('rejects a missing timestamp', () => {
        const ts = String(now());
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), undefined, sign(ts, body), SECRET)).toBe(false);
    });
    it('rejects a future timestamp (> 5 min ahead)', () => {
        const ts = String(now() + 60 * 6);
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), ts, sign(ts, body), SECRET)).toBe(false);
    });
    it('rejects a valid signature made with the wrong secret', () => {
        const ts = String(now());
        expect((0, verify_signature_1.verifySlackSignature)(Buffer.from(body), ts, sign(ts, body), 'different_secret')).toBe(false);
    });
});
//# sourceMappingURL=verify-signature.spec.js.map