export type ChartLabelKey = 'avgPerDay' | 'avgPerWeek' | 'vsPrevious' | 'approxNote' | 'appName' | 'previousToDay' | 'budgetsTitle' | 'safeTitle' | 'wallet' | 'obligations' | 'expectedIncome' | 'spendable' | 'today' | 'forecast' | 'unnamed' | 'budgetsOnTrack' | 'vs' | 'other' | 'incomeWord' | 'expenseWord' | 'incomeVsExpenseTitle' | 'noMerchant' | 'unnamedMerchant' | 'calendarSub' | 'trendsTitle' | 'trendsSub' | 'upcomingTitle' | 'upcomingSub' | 'moreRows' | 'memberTitle' | 'unnamedMember' | 'goalsDebtsTitle' | 'goalsBlock' | 'debtsBlock' | 'lentLabel' | 'borrowedLabel' | 'unnamedDebt';
type Labels = Record<ChartLabelKey, string>;
export declare function chartLabel(lang: string, key: ChartLabelKey, params?: Record<string, string>): string;
export declare function chartLabelTable(): Record<string, Labels>;
type PluralCategory = 'one' | 'few' | 'many' | 'other';
declare const DAYS_LEFT: Record<string, Partial<Record<PluralCategory, string>> & {
    other: string;
}>;
export declare function chartDaysLeft(lang: string, days: number): string;
export declare function daysLeftTable(): typeof DAYS_LEFT;
export declare function chartNetPeriod(lang: string, saved: boolean, months: number): string;
export declare function netPeriodTables(): {
    saved: Record<string, Partial<Record<PluralCategory, string>> & {
        other: string;
    }>;
    overspent: Record<string, Partial<Record<PluralCategory, string>> & {
        other: string;
    }>;
};
export {};
