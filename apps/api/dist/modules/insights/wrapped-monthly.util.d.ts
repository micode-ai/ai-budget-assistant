import type { WrappedResponse } from '@budget/shared-types';
export declare const MIN_HABIT_VISITS = 2;
export interface MonthlyWrappedExpenseRow {
    amount: number;
    currencyCode: string;
    inMonth: boolean;
    date: string;
    weekday: number;
    merchant: string | null;
    source: string;
    categoryId: string | null;
    categoryName: string | null;
    categoryColor: string | null;
}
export interface MonthlyWrappedIncomeRow {
    amount: number;
    currencyCode: string;
    inMonth: boolean;
}
export interface MonthlyWrappedInputs {
    year: number;
    month: number;
    baseCurrency: string;
    generatedAt: string;
    expenses: MonthlyWrappedExpenseRow[];
    incomes: MonthlyWrappedIncomeRow[];
    rates: Record<string, number> | null;
    streakLongest: number;
    streakCurrent: number;
}
export declare function assembleMonthlyWrapped(inputs: MonthlyWrappedInputs): WrappedResponse;
