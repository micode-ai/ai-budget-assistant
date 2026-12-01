export interface DiscountLineItem {
    description?: string | null;
    totalPrice: number;
    lineDiscount?: number;
}
export declare function isDiscountLine(item: DiscountLineItem): boolean;
export declare function extractReceiptDiscounts<T extends DiscountLineItem>(items: T[], existingDiscount: number | null): {
    items: T[];
    discount: number | null;
    removedCount: number;
    basketDiscount: number | null;
};
