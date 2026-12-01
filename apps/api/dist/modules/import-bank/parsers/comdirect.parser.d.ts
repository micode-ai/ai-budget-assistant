import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class ComdirectParser implements BankParser {
    id: "comdirect";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
}
