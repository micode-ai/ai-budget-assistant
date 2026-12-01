import type { ExtractionWarning } from '@budget/shared-types';
import type { ExtractedRow } from './statement-ai.validator';
export declare function findStatementBalances(text: string): {
    opening: number;
    closing: number;
} | null;
export declare function reconcile(rows: ExtractedRow[], balances: {
    opening: number;
    closing: number;
} | null): ExtractionWarning | undefined;
