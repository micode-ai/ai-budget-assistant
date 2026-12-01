import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class IngParser implements BankParser {
    id: "ing";
    displayName: string;
    detect(headers: string[]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private toRow;
}
