import type { DealSuggestion } from '@budget/shared-types';
export interface DealRow {
    resolvedName: string;
    date: Date;
    unitPrice: number;
    merchant: string;
    currency: string;
}
export declare function detectDeals(rows: DealRow[], now?: Date): DealSuggestion[];
