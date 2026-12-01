import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class PkoParser implements BankParser {
    id: "pko";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private toRow;
    private buildDescription;
}
