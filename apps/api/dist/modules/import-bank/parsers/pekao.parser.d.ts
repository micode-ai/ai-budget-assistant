import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class PekaoParser implements BankParser {
    id: "pekao";
    displayName: string;
    detect(headers: string[]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private toRow;
}
