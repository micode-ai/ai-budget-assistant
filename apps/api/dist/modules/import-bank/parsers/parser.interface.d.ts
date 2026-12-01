import type { ImportRow, ColumnMapping } from '@budget/shared-types';
export interface ParserOptions {
    columnMapping?: ColumnMapping;
    amountFormat?: 'polish' | 'standard';
    dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
    delimiter?: string;
    defaultCurrency?: string;
}
export interface ParserResult {
    rows: Omit<ImportRow, 'externalRef' | 'alreadyImported'>[];
    detectedHeaders: string[];
}
export interface BankParser {
    id: 'mbank' | 'pko' | 'revolut' | 'ing' | 'millennium' | 'pekao' | 'erste' | 'alior' | 'universal' | 'ai' | 'monefy' | 'wallet' | 'moneymanager' | 'sparkasse' | 'volksbank' | 'dkb' | 'ing-de' | 'comdirect' | 'commerzbank' | 'n26';
    displayName: string;
    format?: 'csv' | 'pdf';
    detect(headers: string[], sampleRows: string[][]): boolean;
    parse(text: string, opts?: ParserOptions): ParserResult;
}
