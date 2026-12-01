import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class WalletParser implements BankParser {
    id: "wallet";
    displayName: string;
    detect(headers: string[], _sampleRows?: string[][]): boolean;
    parse(text: string, opts?: ParserOptions): ParserResult;
    private toRow;
}
