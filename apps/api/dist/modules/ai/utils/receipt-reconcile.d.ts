export declare const RECEIPT_RECONCILE_TOLERANCE_PCT = 5;
export interface ReconcilableReceipt {
    items?: Array<{
        totalPrice?: number | null;
        lineDiscount?: number | null;
    }> | null;
    discount?: number | null;
    deposit?: number | null;
    total?: number | null;
    subtotal?: number | null;
}
export declare function reconciliationGapPct(receipt: ReconcilableReceipt): number | null;
export declare function isDiscountAlreadyInLines(receipt: ReconcilableReceipt, tolerancePct: number): boolean;
export declare function needsReread(receipt: ReconcilableReceipt, tolerancePct: number): boolean;
export declare function betterRead<T extends ReconcilableReceipt>(first: T, second: T): T;
export declare function buildCorrectionNote(receipt: ReconcilableReceipt, gapPct: number): string;
export declare function withCorrection<T>(request: T, note: string): T;
