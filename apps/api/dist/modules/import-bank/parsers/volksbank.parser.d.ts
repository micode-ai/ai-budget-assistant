import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class VolksbankParser implements BankParser {
    id: "volksbank";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
}
