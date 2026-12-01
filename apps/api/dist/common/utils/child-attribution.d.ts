import type { ChildBenefitCoverage, ChildCostSummary, ExpenseChildLink } from '@budget/shared-types';
export type AttributionMode = 'none' | 'whole' | 'lines';
export interface AttribExpense {
    id: string;
    amount: number;
    currencyCode: string;
    date: string;
    categoryId: string | null;
    discountAmount?: number | null;
    isSplitReceivable?: boolean | null;
    isPlanned?: boolean | null;
}
export interface AttribItem {
    expenseId: string;
    totalPrice: number;
    lineDiscount?: number | null;
    childId: string | null;
    categoryId: string | null;
    canonicalName?: string | null;
}
export declare function resolveAttributionMode(links: ExpenseChildLink[], items: AttribItem[]): AttributionMode;
export declare function childAmounts(expense: AttribExpense, links: ExpenseChildLink[], items: AttribItem[]): Array<{
    childId: string;
    categoryId: string | null;
    amount: number;
}>;
export declare function childCostSummary(input: {
    childId: string;
    expenses: AttribExpense[];
    links: ExpenseChildLink[];
    items: AttribItem[];
    convert: (amount: number, currency: string) => number | null;
    now: Date;
}): ChildCostSummary;
export declare function benefitCoverage(input: {
    childId: string;
    incomes: Array<{
        amount: number;
        currencyCode: string;
        date: string;
        childBenefitChildId: string | null;
        isSplitReceivable?: boolean | null;
    }>;
    spending: number;
    from: string;
    to: string;
    convert: (amount: number, currency: string) => number | null;
}): ChildBenefitCoverage;
export declare function isChildBenefitDescription(description: string | null | undefined): boolean;
export declare function carryChildAttribution(oldItems: Array<{
    canonicalName?: string | null;
    description: string;
    childId: string | null;
}>, newItems: Array<{
    canonicalName?: string | null;
    description: string;
}>, normalize: (s: string) => string): {
    childIds: Array<string | null>;
    lost: number;
};
export declare function normalizeProductKey(name: string): string;
