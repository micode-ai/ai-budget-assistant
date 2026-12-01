import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class DkbParser implements BankParser {
    id: "dkb";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
}
