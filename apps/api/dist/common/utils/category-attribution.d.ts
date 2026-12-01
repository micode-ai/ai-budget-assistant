export interface AttributableSplit {
    categoryId?: string | null;
    amount: unknown;
    isDeleted?: boolean;
    category?: {
        id?: string;
        name?: string;
    } | null;
}
export interface AttributableExpense {
    amount: unknown;
    categoryId?: string | null;
    category?: {
        id?: string;
        name?: string;
    } | null;
    categorySplits?: AttributableSplit[] | null;
    splits?: AttributableSplit[] | null;
}
export interface CategoryAttribution {
    categoryId?: string;
    categoryName: string;
    amount: number;
}
export declare function attributeToCategories(expense: AttributableExpense): CategoryAttribution[];
export declare function attributableAmountForCategories(expense: AttributableExpense, categoryIds: ReadonlySet<string>): number;
