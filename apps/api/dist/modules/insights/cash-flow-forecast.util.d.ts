export { addCycle, addPeriod, startOfDay, isoDay, subscriptionOccurrences, recurringOccurrences, MONTHLY_GAP_MIN, MONTHLY_GAP_MAX, MIN_OCCURRENCES, detectMonthlyIncomeSeries, incomeOccurrences, } from '../../common/utils/cash-flow-dates';
export type { BillingCycle, IncomeRow, MonthlyIncomeSeries } from '../../common/utils/cash-flow-dates';
import type { IncomeRow, MonthlyIncomeSeries } from '../../common/utils/cash-flow-dates';
export declare function irregularIncomeRows<T extends IncomeRow>(incomes: T[], series: MonthlyIncomeSeries[]): T[];
export type ForecastEventKind = 'income' | 'subscription' | 'recurring' | 'planned' | 'debt' | 'owed';
export interface ForecastEvent {
    date: Date;
    kind: ForecastEventKind;
    label: string;
    amount: number;
}
export interface ForecastDay {
    date: string;
    balance: number;
    scheduled: number;
}
export interface ForecastSeries {
    days: ForecastDay[];
    lowest: {
        date: string;
        balance: number;
    };
    endBalance: number;
}
export declare function buildForecastSeries(today: Date, horizonDays: number, startBalance: number, events: ForecastEvent[], typicalDailySpend: number): ForecastSeries;
export interface SpendRow {
    amount: unknown;
    currencyCode: string;
    date: Date;
    description?: string | null;
    merchant?: string | null;
    categoryId?: string | null;
    recurringId?: string | null;
}
export interface SubscriptionRow {
    name: string;
    amount: unknown;
    currencyCode: string;
    categoryId?: string | null;
}
export declare function paysSubscription(e: SpendRow, subs: SubscriptionRow[]): boolean;
