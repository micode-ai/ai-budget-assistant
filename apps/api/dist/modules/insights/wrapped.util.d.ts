import type { WrappedResponse } from '@budget/shared-types';
export declare const MIN_TRACKED_ROWS = 5;
export declare const CATEGORY_MIX_LIMIT = 6;
export declare const RECEIPT_SOURCES: string[];
export interface WrappedExpenseRow {
    amount: number;
    currencyCode: string;
    year: number;
    month: number;
    merchant: string | null;
    source: string;
    categoryId: string | null;
    categoryName: string | null;
    categoryColor: string | null;
}
export interface WrappedIncomeRow {
    amount: number;
    currencyCode: string;
    year: number;
}
export interface WrappedInputs {
    year: number;
    baseCurrency: string;
    generatedAt: string;
    expenses: WrappedExpenseRow[];
    incomes: WrappedIncomeRow[];
    rates: Record<string, number> | null;
    inflationPct: number | null;
    streakLongest: number;
    streakCurrent: number;
}
export declare function round2(n: number): number;
export interface RankedCategory {
    categoryId: string | null;
    name: string;
    color: string | null;
    amount: number;
}
export declare function rankCategories(rows: Pick<WrappedExpenseRow, 'amount' | 'currencyCode' | 'categoryId' | 'categoryName' | 'categoryColor'>[], convert: (amount: number, from: string) => number): {
    categoriesSorted: RankedCategory[];
    pct: (amount: number) => number;
};
export declare function assembleWrapped(inputs: WrappedInputs): WrappedResponse;
