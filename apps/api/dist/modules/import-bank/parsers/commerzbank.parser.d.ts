import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class CommerzbankParser implements BankParser {
    id: "commerzbank";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
}
