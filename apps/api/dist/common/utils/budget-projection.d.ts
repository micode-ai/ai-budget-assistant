export declare const MIN_DAYS_FOR_BUDGET_PROJECTION = 5;
export interface BudgetProjectionInputs {
    spent: number;
    dailyTotals: number[];
    daysElapsed: number;
    totalDays: number;
}
export interface BudgetProjectionEstimate {
    projectedTotal: number | null;
    dailyRate: number | null;
}
export declare function projectBudgetSpend({ spent, dailyTotals, daysElapsed, totalDays, }: BudgetProjectionInputs): BudgetProjectionEstimate;
