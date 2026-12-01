import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class MillenniumParser implements BankParser {
    id: "millennium";
    displayName: string;
    detect(headers: string[]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private toRow;
}
