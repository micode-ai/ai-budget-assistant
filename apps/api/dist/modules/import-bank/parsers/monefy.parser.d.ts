import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class MonefyParser implements BankParser {
    id: "monefy";
    displayName: string;
    detect(headers: string[], _sampleRows?: string[][]): boolean;
    parse(text: string, opts?: ParserOptions): ParserResult;
    private columnIndexes;
    private toRow;
}
