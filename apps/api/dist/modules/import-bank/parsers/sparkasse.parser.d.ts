import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
export declare class SparkasseParser implements BankParser {
    id: "sparkasse";
    displayName: string;
    detect(headers: string[], sampleRows?: string[][]): boolean;
    parse(text: string, _opts?: ParserOptions): ParserResult;
}
