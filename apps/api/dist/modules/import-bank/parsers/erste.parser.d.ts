import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class ErsteParser implements BankParser {
    id: "erste";
    displayName: string;
    format: "pdf";
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
    private toRow;
}
