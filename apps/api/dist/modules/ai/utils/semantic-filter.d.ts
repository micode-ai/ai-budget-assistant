export interface FilterExpense {
    id: string;
    description?: string | null;
    merchant?: string | null;
    category?: string | null;
    amount: number;
    currencyCode?: string | null;
}
export interface RawItem {
    id: string;
    description?: string | null;
    canonicalName?: string | null;
    totalPrice: number | string;
}
export interface RawExpenseForUnits {
    id: string;
    amount: number;
    currencyCode?: string | null;
    description?: string | null;
    merchant?: string | null;
    category?: string | null;
    date?: string;
    items?: RawItem[] | null;
}
export interface SearchUnit extends FilterExpense {
    expenseId: string;
    isItem: boolean;
    date?: string;
}
export declare function buildSearchUnits(expenses: RawExpenseForUnits[], convert: (amount: number, fromCurrency: string | null | undefined) => {
    amount: number;
    currencyCode: string;
}): SearchUnit[];
export declare function buildCandidateLines(expenses: FilterExpense[]): string;
export declare function parseMatchedIndices(raw: string, count: number): Set<number>;
export declare function deterministicMatchIndices(expenses: FilterExpense[], keyword: string): Set<number>;
export declare function selectByIndices<T>(expenses: T[], indices: Set<number>): T[];
export declare function computeTotalsByCurrency(expenses: FilterExpense[]): Record<string, number>;
export interface CategoryTotal {
    category: string;
    amount: number;
    count: number;
    currencyCode: string;
}
export declare function computeCategoryTotals(expenses: FilterExpense[]): CategoryTotal[];
