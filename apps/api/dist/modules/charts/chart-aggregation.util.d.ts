import { AttributableSplit } from '../../common/utils/category-attribution';
export interface ChartExpenseRow {
    id: string;
    amount: number;
    currencyCode: string;
    date: Date;
    categoryId: string | null;
    categorySplits?: AttributableSplit[] | null;
    splits?: AttributableSplit[] | null;
    merchant?: string | null;
    userId?: string | null;
}
export interface ChartRefundRow {
    amount: number;
    currencyCode: string;
    date: Date;
    refundOfExpense: ChartExpenseRow | null;
}
export interface ChartSlice {
    name: string;
    amount: number;
    pct: number;
}
export declare function dayKeyOf(date: Date): string;
export declare function convertRows<T extends {
    amount: number;
    currencyCode: string;
    categorySplits?: AttributableSplit[] | null;
    splits?: AttributableSplit[] | null;
}>(rows: T[], base: string, rates: Record<string, number> | null): {
    rows: T[];
    fxApproximate: boolean;
};
export declare function bucketByDay(rows: ChartExpenseRow[], refunds: ChartRefundRow[], from: string, to: string): Map<string, number>;
export declare function totalsByParentCategory(rows: ChartExpenseRow[], refunds: ChartRefundRow[], parentOf: (id: string) => string | null): Map<string | null, number>;
export declare function totalsByMember(rows: ChartExpenseRow[], refunds: ChartRefundRow[]): Map<string | null, number>;
export declare function topWithOther(totals: Map<string | null, number>, names: (id: string | null) => string, otherLabel: string, max?: number): ChartSlice[];
export interface ChartIncomeRow {
    amount: number;
    date: Date;
}
export declare function monthlyIncomeExpense(expenses: ChartExpenseRow[], refunds: ChartRefundRow[], incomes: ChartIncomeRow[], windows: {
    from: string;
    to: string;
}[]): {
    income: number;
    expense: number;
}[];
export interface ChartMerchantRow {
    amount: number;
    merchant?: string | null;
}
export interface MerchantTotal {
    key: string;
    merchant: string;
    amount: number;
}
export declare function groupMerchantTotals(rows: ChartMerchantRow[]): {
    groups: MerchantTotal[];
    noMerchantAmount: number;
};
