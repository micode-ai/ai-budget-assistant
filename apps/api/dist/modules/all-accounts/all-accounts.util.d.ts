import type { AllAccountsCategoryRow, AllAccountsMoney, AllAccountsMonth } from '@budget/shared-types';
import type { LedgerRow, MergedCategory } from './all-accounts.types';
interface CatNode {
    name: string;
    systemKey: string | null;
    nameCustomized: boolean;
    type: 'expense' | 'income';
}
export type MergeableCategory = CatNode & {
    parent: CatNode | null;
};
export declare function mergedCategory(cat: MergeableCategory | null, opts: {
    language: string;
    namesReadable: boolean;
}, fallbackType?: 'expense' | 'income'): MergedCategory;
export declare function monthsBetween(start: string, end: string): string[];
export declare function previousPeriod(start: string, end: string): {
    start: string;
    end: string;
};
export declare function aggregateLedger(rows: LedgerRow[], accountIds: string[], start: string, end: string): {
    totals: AllAccountsMoney;
    perAccount: Record<string, AllAccountsMoney>;
    months: AllAccountsMonth[];
    expenseCategories: AllAccountsCategoryRow[];
    incomeCategories: AllAccountsCategoryRow[];
    fxApproximate: boolean;
};
export {};
