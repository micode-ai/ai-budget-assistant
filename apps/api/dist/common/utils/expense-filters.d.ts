export declare const EXCLUDE_SPLIT_RECEIVABLE: {
    readonly isSplitReceivable: false;
};
export declare function categoryOrSplitFilter(categoryIds: readonly string[]): {
    OR: ({
        categoryId: {
            in: string[];
        };
        categorySplits?: undefined;
    } | {
        categorySplits: {
            some: {
                isDeleted: boolean;
                categoryId: {
                    in: string[];
                };
            };
        };
        categoryId?: undefined;
    })[];
};
