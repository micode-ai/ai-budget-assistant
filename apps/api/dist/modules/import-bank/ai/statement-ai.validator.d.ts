import type { ColumnMapping } from '@budget/shared-types';
export interface InferredMapping {
    mapping: ColumnMapping;
    amountFormat: 'polish' | 'standard';
    dateFormat: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
    bankLabel?: string;
}
export interface ExtractedRow {
    date: string;
    amount: number;
    currencyCode: string;
    description: string;
    merchant?: string;
}
export declare function validateMappingResponse(raw: string, headers: string[]): InferredMapping | null;
export declare function validateExtractedRows(raw: string): ExtractedRow[];
