import type { DigestFacts } from './digest-facts.util';
export declare const DIGEST_LANGS: readonly string[];
export declare function fallbackText(f: DigestFacts, lang: string): string;
export declare function extractNumbers(text: string): number[];
export declare function allowedNumbers(f: DigestFacts): number[];
export declare function isFaithful(text: string, f: DigestFacts): boolean;
export declare function templateLanguage(lang: string): string;
