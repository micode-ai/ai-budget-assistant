export interface RestoreCredentialConfig {
    rpId: string;
    rpName: string;
    expectedOrigins: string[];
}
export declare function fingerprintHexToApkKeyHash(fingerprint: string): string;
export declare function apkKeyHashOrigin(fingerprint: string): string;
export declare function resolveRestoreCredentialConfig(env: NodeJS.ProcessEnv): RestoreCredentialConfig;
