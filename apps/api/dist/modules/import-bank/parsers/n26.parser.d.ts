import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class N26Parser implements BankParser {
    id: "n26";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, opts?: ParserOptions): ParserResult;
}
