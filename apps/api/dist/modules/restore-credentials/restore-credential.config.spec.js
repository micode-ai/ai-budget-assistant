"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const restore_credential_config_1 = require("./restore-credential.config");
const FINGERPRINT = 'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:' +
    'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89';
const FLAT = FINGERPRINT.replace(/:/g, '');
describe('fingerprintHexToApkKeyHash', () => {
    it('re-encodes the same bytes as unpadded base64url', () => {
        const hash = (0, restore_credential_config_1.fingerprintHexToApkKeyHash)(FINGERPRINT);
        expect(Buffer.from(hash, 'base64url').toString('hex').toUpperCase()).toBe(FLAT);
    });
    it('produces url-safe output with no padding', () => {
        const hash = (0, restore_credential_config_1.fingerprintHexToApkKeyHash)(FINGERPRINT);
        expect(hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });
    it('accepts lowercase and already-flat input', () => {
        expect((0, restore_credential_config_1.fingerprintHexToApkKeyHash)(FLAT.toLowerCase())).toBe((0, restore_credential_config_1.fingerprintHexToApkKeyHash)(FINGERPRINT));
    });
    it('rejects anything that is not a 32-byte hex fingerprint', () => {
        expect(() => (0, restore_credential_config_1.fingerprintHexToApkKeyHash)('AB:CD')).toThrow(/SHA-256/);
        expect(() => (0, restore_credential_config_1.fingerprintHexToApkKeyHash)(`${FLAT}00`)).toThrow(/SHA-256/);
        expect(() => (0, restore_credential_config_1.fingerprintHexToApkKeyHash)(FLAT.replace('A', 'Z'))).toThrow(/SHA-256/);
    });
});
describe('apkKeyHashOrigin', () => {
    it('prefixes the android origin scheme', () => {
        expect((0, restore_credential_config_1.apkKeyHashOrigin)(FINGERPRINT)).toBe(`android:apk-key-hash:${(0, restore_credential_config_1.fingerprintHexToApkKeyHash)(FINGERPRINT)}`);
    });
});
describe('resolveRestoreCredentialConfig', () => {
    it('defaults the rp id to the apex domain', () => {
        const cfg = (0, restore_credential_config_1.resolveRestoreCredentialConfig)({
            RESTORE_CREDENTIAL_CERT_FINGERPRINTS: FINGERPRINT,
        });
        expect(cfg.rpId).toBe('ai-budget.pl');
    });
    it('turns every configured fingerprint into an expected origin', () => {
        const second = FLAT.replace(/^AB/, 'CD');
        const cfg = (0, restore_credential_config_1.resolveRestoreCredentialConfig)({
            RESTORE_CREDENTIAL_CERT_FINGERPRINTS: ` ${FINGERPRINT} , ${second} `,
        });
        expect(cfg.expectedOrigins).toEqual([
            (0, restore_credential_config_1.apkKeyHashOrigin)(FINGERPRINT),
            (0, restore_credential_config_1.apkKeyHashOrigin)(second),
        ]);
    });
    it('throws when no fingerprint is configured', () => {
        expect(() => (0, restore_credential_config_1.resolveRestoreCredentialConfig)({})).toThrow(/RESTORE_CREDENTIAL_CERT_FINGERPRINTS/);
    });
});
//# sourceMappingURL=restore-credential.config.spec.js.map