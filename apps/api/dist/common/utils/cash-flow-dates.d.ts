export type BillingCycle = 'monthly' | 'yearly' | 'quarterly' | 'weekly';
export declare function addCycle(date: Date, cycle: BillingCycle): Date;
export declare function addPeriod(date: Date, period: string): Date;
export declare function startOfDay(d: Date): Date;
export declare function isoDay(d: Date): string;
export declare function subscriptionOccurrences(nextRenewalDate: Date, cycle: BillingCycle, today: Date, until: Date): Date[];
export declare function recurringOccurrences(latestDate: Date, period: string, today: Date, until: Date): Date[];
export declare const MONTHLY_GAP_MIN = 25;
export declare const MONTHLY_GAP_MAX = 35;
export declare const MIN_OCCURRENCES = 2;
export interface IncomeRow {
    amount: unknown;
    currencyCode: string;
    description?: string | null;
    date: Date;
}
export interface MonthlyIncomeSeries {
    label: string;
    amount: number;
    currencyCode: string;
    lastDate: Date;
    avgGapMs: number;
}
export declare function detectMonthlyIncomeSeries(incomes: IncomeRow[]): MonthlyIncomeSeries[];
export declare function incomeOccurrences(series: MonthlyIncomeSeries, today: Date, until: Date): Date[];
