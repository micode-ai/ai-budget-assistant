export declare const DAY_MS: number;
export declare const DUP_DAY_MS: number;
export declare const PRICE_INCREASE_FACTOR = 1.1;
export declare const SPIKE_THRESHOLD_PERCENT = 30;
export declare function expensePayee(e: {
    merchant?: string | null;
    description?: string | null;
}): string;
export declare function payeesLooselyMatch(a: string, b: string): boolean;
export declare function isPushReceiptPair(a?: string | null, b?: string | null): boolean;
export declare function pickPushReceiptCounterpart<T extends {
    merchant?: string | null;
    description?: string | null;
    source?: string | null;
}>(expense: {
    merchant?: string | null;
    description?: string | null;
    source?: string | null;
}, candidates: T[]): T | null;
export declare const USER_ENTERED_SOURCES: ReadonlySet<string>;
export declare function isUserEnteredSource(source?: string | null): boolean;
export declare function isManualReceiptPair(a?: string | null, b?: string | null): boolean;
export declare function pickManualReceiptCounterpart<T extends {
    merchant?: string | null;
    description?: string | null;
    source?: string | null;
}>(expense: {
    merchant?: string | null;
    description?: string | null;
    source?: string | null;
}, candidates: T[]): T | null;
export declare function normalizeMerchant(merchant: string): string;
export declare function suppressionSubject(type: string, params: Record<string, unknown> | null | undefined, categoryId?: string | null): string | null;
export declare function monthKey(date: Date): string;
export declare function detectCycle(dates: Date[]): 'monthly' | 'weekly' | null;
