import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
type DateOrder = 'dmy' | 'mdy';
export declare class MoneyManagerParser implements BankParser {
    id: "moneymanager";
    displayName: string;
    detect(headers: string[], _sampleRows?: string[][]): boolean;
    parse(text: string, opts?: ParserOptions): ParserResult;
    private variantOf;
    private toFullRow;
    private toSimpleRow;
}
export declare function resolveDateOrder(tokens: string[]): DateOrder;
export {};
