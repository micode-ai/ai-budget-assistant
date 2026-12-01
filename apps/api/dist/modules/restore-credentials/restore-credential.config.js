"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fingerprintHexToApkKeyHash = fingerprintHexToApkKeyHash;
exports.apkKeyHashOrigin = apkKeyHashOrigin;
exports.resolveRestoreCredentialConfig = resolveRestoreCredentialConfig;
const SHA256_HEX = /^[0-9a-fA-F]{64}$/;
function fingerprintHexToApkKeyHash(fingerprint) {
    const hex = fingerprint.replace(/:/g, '').trim();
    if (!SHA256_HEX.test(hex)) {
        throw new Error(`Expected a 32-byte SHA-256 certificate fingerprint, got "${fingerprint}"`);
    }
    return Buffer.from(hex, 'hex').toString('base64url');
}
function apkKeyHashOrigin(fingerprint) {
    return `android:apk-key-hash:${fingerprintHexToApkKeyHash(fingerprint)}`;
}
function resolveRestoreCredentialConfig(env) {
    const raw = (env.RESTORE_CREDENTIAL_CERT_FINGERPRINTS || '').trim();
    if (!raw) {
        throw new Error('RESTORE_CREDENTIAL_CERT_FINGERPRINTS is not set; restore credentials ' +
            'cannot verify any Android origin without it');
    }
    const expectedOrigins = raw
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean)
        .map(apkKeyHashOrigin);
    return {
        rpId: env.RESTORE_CREDENTIAL_RP_ID || 'ai-budget.pl',
        rpName: env.RESTORE_CREDENTIAL_RP_NAME || 'AI Budget Assistant',
        expectedOrigins,
    };
}
//# sourceMappingURL=restore-credential.config.js.map