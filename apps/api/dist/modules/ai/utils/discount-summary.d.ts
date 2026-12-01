export declare const DISCOUNT_TOP_MERCHANTS = 5;
export declare const DISCOUNT_RECENT_RECEIPTS = 5;
export interface DiscountRow {
    id?: string;
    date: Date | string;
    merchant?: string | null;
    description?: string | null;
    discountAmount: unknown;
    currencyCode?: string | null;
}
export interface DiscountMerchantTotal {
    merchant: string;
    amount: number;
    receiptCount: number;
}
export interface DiscountReceipt {
    date: string;
    merchant: string | null;
    amount: number;
    expenseId?: string;
}
export interface DiscountSummary {
    total: number;
    receiptCount: number;
    totalsByCurrency: Record<string, number>;
    byMerchant: DiscountMerchantTotal[];
    recent: DiscountReceipt[];
    unconvertedCount: number;
}
export type DiscountConverter = (amount: number, from: string) => number | null;
export declare function summariseDiscounts(rows: DiscountRow[], convert: DiscountConverter, limits?: {
    merchants?: number;
    recent?: number;
}): DiscountSummary;
