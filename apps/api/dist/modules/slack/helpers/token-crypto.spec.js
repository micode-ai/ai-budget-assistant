"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const token_crypto_1 = require("./token-crypto");
const KEY = 'a'.repeat(64);
describe('token-crypto', () => {
    it('round-trips a token', () => {
        const enc = (0, token_crypto_1.encryptToken)('xoxb-123-secret', KEY);
        expect(enc).not.toContain('xoxb-123-secret');
        expect(enc.split(':')).toHaveLength(3);
        expect((0, token_crypto_1.decryptToken)(enc, KEY)).toBe('xoxb-123-secret');
    });
    it('produces a different ciphertext each call (random IV)', () => {
        expect((0, token_crypto_1.encryptToken)('same', KEY)).not.toBe((0, token_crypto_1.encryptToken)('same', KEY));
    });
    it('returns "" on a tampered ciphertext', () => {
        const enc = (0, token_crypto_1.encryptToken)('xoxb-abc', KEY);
        const [iv, tag, data] = enc.split(':');
        const tampered = [iv, tag, Buffer.from('zzzz').toString('base64')].join(':');
        expect((0, token_crypto_1.decryptToken)(tampered, KEY)).toBe('');
    });
    it('returns "" with the wrong key', () => {
        const enc = (0, token_crypto_1.encryptToken)('xoxb-abc', KEY);
        expect((0, token_crypto_1.decryptToken)(enc, 'b'.repeat(64))).toBe('');
    });
    it('returns "" on malformed input', () => {
        expect((0, token_crypto_1.decryptToken)('not-valid', KEY)).toBe('');
        expect((0, token_crypto_1.decryptToken)('', KEY)).toBe('');
    });
});
//# sourceMappingURL=token-crypto.spec.js.map