import type { ChartRequest } from './chart-types';
export type ChartChannel = 'telegram' | 'whatsapp' | 'slack';
export interface ChartPickerButton {
    id: string;
    label: string;
    kind?: 'type' | 'group' | 'period';
    selected?: boolean;
}
export declare function isGroupButtonId(id: string): boolean;
export interface ChartSender {
    readonly channel: ChartChannel;
    sendChart(target: string, png: Buffer, caption: string, buttons: ChartPickerButton[][], lang?: string): Promise<void>;
    sendText(target: string, text: string): Promise<void>;
    sendPicker?(target: string, buttons: ChartPickerButton[][], lang?: string, opts?: {
        typesOnly?: boolean;
    }): Promise<void>;
}
export declare class ChartSenderRegistry {
    private readonly senders;
    register(sender: ChartSender): void;
    get(channel: ChartChannel): ChartSender | undefined;
}
export declare const PICKER_TYPES: readonly [{
    readonly type: "spending_period";
    readonly key: "chartTypeSpending";
    readonly pro: false;
}, {
    readonly type: "month_vs_month";
    readonly key: "chartTypeMonth";
    readonly pro: true;
}, {
    readonly type: "by_category";
    readonly key: "chartTypeCategory";
    readonly pro: false;
}, {
    readonly type: "budgets";
    readonly key: "chartTypeBudgets";
    readonly pro: true;
}, {
    readonly type: "safe_to_spend";
    readonly key: "chartTypeSafe";
    readonly pro: true;
}, {
    readonly type: "income_vs_expense";
    readonly key: "chartTypeIncomeExpense";
    readonly pro: true;
}, {
    readonly type: "top_merchants";
    readonly key: "chartTypeMerchants";
    readonly pro: true;
}, {
    readonly type: "spending_calendar";
    readonly key: "chartTypeCalendar";
    readonly pro: true;
}, {
    readonly type: "category_trends";
    readonly key: "chartTypeTrends";
    readonly pro: true;
}, {
    readonly type: "upcoming_charges";
    readonly key: "chartTypeUpcoming";
    readonly pro: true;
}, {
    readonly type: "member_split";
    readonly key: "chartTypeMembers";
    readonly pro: true;
}, {
    readonly type: "goals_debts";
    readonly key: "chartTypeGoalsDebts";
    readonly pro: true;
}];
export declare const PICKER_GROUPS: readonly [{
    readonly key: "chartGroupSpending";
    readonly types: readonly ["spending_period", "by_category", "top_merchants", "spending_calendar", "category_trends"];
}, {
    readonly key: "chartGroupBudget";
    readonly types: readonly ["month_vs_month", "income_vs_expense", "budgets", "safe_to_spend", "upcoming_charges"];
}, {
    readonly key: "chartGroupFamily";
    readonly types: readonly ["member_split", "goals_debts"];
}];
export declare const PICKER_TYPE_GROUP: readonly number[];
export declare const PICKER_PERIODS: readonly [{
    readonly period: "this_week";
    readonly key: "chartPeriodWeek";
}, {
    readonly period: "this_month";
    readonly key: "chartPeriodMonth";
}, {
    readonly period: "last_month";
    readonly key: "chartPeriodLastMonth";
}, {
    readonly period: "last_3_months";
    readonly key: "chartPeriod3Months";
}];
export declare function pickerButtons(lang: string, current: ChartRequest, tier: 'free' | 'pro' | 'business', groupIdx?: number): ChartPickerButton[][];
