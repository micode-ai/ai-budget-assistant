import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class RevolutParser implements BankParser {
    id: "revolut";
    displayName: string;
    detect(headers: string[]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private toRow;
    private parseDate;
}
