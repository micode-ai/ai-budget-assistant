import type { ImportReportResponse } from '@budget/shared-types';
export declare const MIN_REPORT_EXPENSES = 10;
export declare const REPORT_CATEGORY_LIMIT = 6;
export declare const REPORT_MERCHANT_LIMIT = 5;
export declare const REPORT_DUPLICATE_LIMIT = 5;
export declare const BUDGET_SUGGESTION_LIMIT = 5;
export interface ImportReportExpenseRow {
    id: string;
    amount: number;
    currencyCode: string;
    date: Date;
    merchant: string | null;
    description: string | null;
    categoryId: string | null;
    categoryName: string | null;
    categoryColor: string | null;
}
export interface ImportReportIncomeRow {
    amount: number;
    currencyCode: string;
}
export interface ImportReportInputs {
    batchId: string;
    baseCurrency: string;
    expenses: ImportReportExpenseRow[];
    incomes: ImportReportIncomeRow[];
    rates: Record<string, number> | null;
    trackedSubscriptionNames: Set<string>;
    budgetedCategoryIds: Set<string>;
}
export declare function niceBudget(amount: number): number;
export declare function seriesCycle(dates: Date[]): 'monthly' | 'weekly' | null;
export declare function buildImportReport(inputs: ImportReportInputs): ImportReportResponse;
