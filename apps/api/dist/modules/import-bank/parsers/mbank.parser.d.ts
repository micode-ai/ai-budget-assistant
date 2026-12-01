import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class MBankParser implements BankParser {
    id: "mbank";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private extractCurrency;
    private toRow;
}
