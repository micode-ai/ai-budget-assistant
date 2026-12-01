import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
import type { ExtractedRow } from '../ai/statement-ai.validator';
export declare function toParserResult(rows: ExtractedRow[]): ParserResult;
export declare class AiStatementParser implements BankParser {
    id: "ai";
    displayName: string;
    format: "pdf";
    detect(_headers: string[], _sampleRows: string[][]): boolean;
    parse(_text: string, _opts?: ParserOptions): ParserResult;
}
