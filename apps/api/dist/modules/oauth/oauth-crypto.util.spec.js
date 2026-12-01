"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const oauth_crypto_util_1 = require("./oauth-crypto.util");
describe('oauth-crypto.util', () => {
    it('generateToken has prefix and 43 base64url chars', () => {
        expect((0, oauth_crypto_util_1.generateToken)('aba_at_')).toMatch(/^aba_at_[A-Za-z0-9_-]{43}$/);
        expect((0, oauth_crypto_util_1.generateToken)('aba_ac_')).toMatch(/^aba_ac_[A-Za-z0-9_-]{43}$/);
        expect((0, oauth_crypto_util_1.generateToken)('aba_at_')).not.toBe((0, oauth_crypto_util_1.generateToken)('aba_at_'));
    });
    it('generateClientId is aba_ci_ + 16 bytes', () => {
        expect((0, oauth_crypto_util_1.generateClientId)()).toMatch(/^aba_ci_[A-Za-z0-9_-]{22}$/);
    });
    it('sha256Hex', () => {
        expect((0, oauth_crypto_util_1.sha256Hex)('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    });
    it('verifyPkceS256 RFC 7636 vector', () => {
        const v = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
        const c = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
        expect((0, oauth_crypto_util_1.verifyPkceS256)(v, c)).toBe(true);
        expect((0, oauth_crypto_util_1.verifyPkceS256)(v + 'x', c)).toBe(false);
        expect((0, oauth_crypto_util_1.verifyPkceS256)(v.slice(0, 42), c)).toBe(false);
        expect((0, oauth_crypto_util_1.verifyPkceS256)(v + '!', c)).toBe(false);
    });
    it('safeEqual', () => {
        expect((0, oauth_crypto_util_1.safeEqual)('ab12', 'ab12')).toBe(true);
        expect((0, oauth_crypto_util_1.safeEqual)('ab12', 'ab13')).toBe(false);
        expect((0, oauth_crypto_util_1.safeEqual)('ab12', 'ab1')).toBe(false);
    });
});
//# sourceMappingURL=oauth-crypto.util.spec.js.map