export declare const DEPOSIT_TOP_MERCHANTS = 5;
export declare const DEPOSIT_RECENT_RECEIPTS = 5;
export interface DepositRow {
    id?: string;
    date: Date | string;
    merchant?: string | null;
    description?: string | null;
    depositAmount: unknown;
    currencyCode?: string | null;
}
export interface DepositMerchantTotal {
    merchant: string;
    amount: number;
    receiptCount: number;
}
export interface DepositReceipt {
    date: string;
    merchant: string | null;
    amount: number;
    expenseId?: string;
}
export interface DepositSummary {
    total: number;
    receiptCount: number;
    totalsByCurrency: Record<string, number>;
    byMerchant: DepositMerchantTotal[];
    recent: DepositReceipt[];
    unconvertedCount: number;
}
export type DepositConverter = (amount: number, from: string) => number | null;
export declare function summariseDeposits(rows: DepositRow[], convert: DepositConverter, limits?: {
    merchants?: number;
    recent?: number;
}): DepositSummary;
