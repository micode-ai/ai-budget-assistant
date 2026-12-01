import type { BankParser } from './parser.interface';
export declare const PARSERS: BankParser[];
export declare function getParserById(id: BankParser['id']): BankParser | undefined;
export declare function detectParser(headers: string[], sampleRows?: string[][]): BankParser | undefined;
export declare function detectPdfParser(lines: string[]): BankParser | undefined;
