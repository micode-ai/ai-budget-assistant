import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class AliorParser implements BankParser {
    id: "alior";
    displayName: string;
    format: "pdf";
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private extractMerchant;
}
