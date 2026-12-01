export declare const MIN_SALT_LENGTH = 32;
export declare function usableCommunitySalt(raw: string | undefined | null): string | null;
export declare const SCAN_ATTESTATION_VERSION = 1;
export declare const SCAN_ATTESTATION_TTL_MS: number;
export declare const SCAN_ATTESTATION_MAX_LINES = 100;
export declare const ATTESTED_NAME_MAX_LEN = 64;
export interface ScanAttestationPayload {
    v: 1;
    u: string;
    a: string;
    iat: number;
    m: string;
    c: string;
    d: string;
    t: string | null;
    tot: number;
    loc: [number, number];
    h: string[];
}
export declare function quantityMilli(quantity: unknown): number;
export declare function totalCents(totalPrice: unknown): number;
export declare function attestedUnitPrice(quantity: unknown, totalPrice: unknown): number;
export declare function attestedLineHash(canonicalName: string, quantity: number, totalPrice: number): string;
export declare function signScanAttestation(salt: string, payload: ScanAttestationPayload): string;
export declare function verifyScanAttestation(salt: string, token: string | undefined | null, expected: {
    userId: string;
    accountId: string;
    now: Date;
}): ScanAttestationPayload | null;
export declare function receiptContentKey(salt: string, p: ScanAttestationPayload): string;
