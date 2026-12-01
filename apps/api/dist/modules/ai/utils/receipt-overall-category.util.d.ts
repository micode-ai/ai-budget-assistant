export interface OverallCategoryGroup {
    categoryId: string | null;
    categoryName: string;
    amount: number;
}
export declare function reconcileReceiptCategory(input: {
    ruleCategoryId: string | null | undefined;
    model: {
        categoryId: string | null | undefined;
        name: string | null | undefined;
    };
    groups: OverallCategoryGroup[];
}): {
    categoryId: string | null;
    categorySuggestion: string | null;
};
