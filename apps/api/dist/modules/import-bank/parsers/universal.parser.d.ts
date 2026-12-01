import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class UniversalParser implements BankParser {
    id: "universal";
    displayName: string;
    detect(_headers: string[], _sampleRows: string[][]): boolean;
    parse(text: string, opts?: ParserOptions): ParserResult;
    private toRow;
}
