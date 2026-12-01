export interface SplitInputItem {
    index: number;
    amount: number;
    lineDiscount?: number;
    categoryId: string | null;
    categoryName: string | null;
}
export interface ReceiptCategorySplit {
    categoryId: string;
    categoryName: string;
    amount: number;
    percentage: number;
    itemIndexes: number[];
}
export interface ReceiptSplitConfig {
    tolerancePct: number;
}
export declare const RECEIPT_SPLIT_DEFAULTS: ReceiptSplitConfig;
export declare function receiptTotalsReconcile(params: {
    items: Array<{
        amount: number;
        lineDiscount?: number;
    }>;
    total: number;
    discount?: number | null;
    deposit?: number | null;
    tolerancePct?: number;
}): boolean;
export declare function buildCategorySplits(params: {
    items: SplitInputItem[];
    total: number;
    discount?: number | null;
    deposit?: number | null;
    depositGroup?: {
        categoryId: string;
        categoryName: string;
    } | null;
    config?: ReceiptSplitConfig;
}): ReceiptCategorySplit[];
export interface ExistingSplitShare {
    categoryId: string;
    amount: number;
}
export interface RescaledSplit {
    categoryId: string;
    amount: number;
    percentage: number;
}
export declare function rescaleSplits(splits: ExistingSplitShare[], total: number): RescaledSplit[];
