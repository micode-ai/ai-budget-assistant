export interface SplitWithLines {
    categoryId: string | null;
    itemIndexes: number[];
}
export declare function buildItemCategoryMap(splits: SplitWithLines[] | undefined): Map<number, string>;
export interface ResolvedSplit {
    categoryId: string;
    categoryName: string;
    amount: number;
    percentage: number;
    itemIndexes: number[];
}
export declare function resolveProposedSplits(splits: Array<SplitWithLines & {
    categoryName: string;
    amount: number;
    percentage: number;
}>, createCategory: (name: string) => Promise<{
    id: string;
}>): Promise<ResolvedSplit[]>;
