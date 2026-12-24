import type { ImportRow, ColumnMapping } from '@budget/shared-types';

export interface ParserOptions {
  columnMapping?: ColumnMapping;
  amountFormat?: 'polish' | 'standard';
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
  delimiter?: string;
  /**
   * Currency to stamp on a row when the mapping has no `currency` column.
   * Defaults to `'PLN'` when omitted — every existing caller omits it, so
   * that default preserves UniversalParser's pre-existing behaviour.
   */
  defaultCurrency?: string;
}

export interface ParserResult {
  rows: Omit<ImportRow, 'externalRef' | 'alreadyImported'>[];
  detectedHeaders: string[];
  /** Rows left out on purpose (a card statement's "payment received"); not parse errors. */
  ignoredRows?: number;
  /** Per-currency opening/closing balance, when the file carries a running balance. */
  balances?: { currencyCode: string; opening: number; closing: number; fees?: number }[];
}

export interface BankParser {
  id: 'mbank' | 'pko' | 'revolut' | 'ing' | 'millennium' | 'pekao' | 'erste' | 'alior' | 'universal' | 'ai' | 'monefy' | 'wallet' | 'moneymanager'
    | 'sparkasse' | 'volksbank' | 'dkb' | 'ing-de' | 'comdirect' | 'commerzbank' | 'n26'
    | 'privatbank' | 'monobank' | 'nubank' | 'ofx';
  displayName: string;
  /**
   * Input format the parser consumes. 'csv' parsers receive decoded CSV text;
   * 'pdf' parsers receive text extracted from a PDF statement. Defaults to 'csv'.
   */
  format?: 'csv' | 'pdf';
  detect(headers: string[], sampleRows: string[][]): boolean;
  parse(text: string, opts?: ParserOptions): ParserResult;
}
