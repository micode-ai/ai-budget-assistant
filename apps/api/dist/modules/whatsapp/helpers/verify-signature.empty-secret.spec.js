"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = require("crypto");
const verify_signature_1 = require("./verify-signature");
const verify_signature_2 = require("../../slack/helpers/verify-signature");
describe('webhook signatures with no secret configured', () => {
    const body = Buffer.from('{"x":1}');
    it('WhatsApp rejects even a correctly computed empty-key signature', () => {
        const sig = 'sha256=' + (0, crypto_1.createHmac)('sha256', '').update(body).digest('hex');
        expect((0, verify_signature_1.verifySignature)(body, sig, '')).toBe(false);
    });
    it('Slack rejects even a correctly computed empty-key signature', () => {
        const ts = String(Math.floor(Date.now() / 1000));
        const sig = 'v0=' + (0, crypto_1.createHmac)('sha256', '').update(`v0:${ts}:${body.toString('utf8')}`).digest('hex');
        expect((0, verify_signature_2.verifySlackSignature)(body, ts, sig, '')).toBe(false);
    });
});
//# sourceMappingURL=verify-signature.empty-secret.spec.js.map