import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class IngDeParser implements BankParser {
    id: "ing-de";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
}
