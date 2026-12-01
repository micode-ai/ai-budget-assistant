export type TokenPrefix = 'aba_at_' | 'aba_rt_' | 'aba_cs_' | 'aba_ac_';
export declare function generateToken(prefix: TokenPrefix): string;
export declare function generateClientId(): string;
export declare function sha256Hex(v: string): string;
export declare function safeEqual(a: string, b: string): boolean;
export declare function verifyPkceS256(verifier: string, challenge: string): boolean;
