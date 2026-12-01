import type { ReceiptCheckFinding } from '@budget/shared-types';
export interface ReceiptCheckLine {
    canonicalName: string;
    unitPrice: number;
    quantity: number;
}
export interface ReceiptCheckPoint {
    date: string;
    price: number;
}
export interface ReceiptCheckHistory {
    canonicalName: string;
    currency: string;
    points: ReceiptCheckPoint[];
}
export interface CommunityBaseline {
    canonicalName: string;
    medianPrice: number;
    currency: string;
}
export interface ReceiptCheckConfig {
    lookbackWeeks: number;
    minPoints: number;
    minRisePct: number;
    maxRisePct: number;
    minAmount: number;
    maxFindings: number;
}
export declare const RECEIPT_CHECK_DEFAULTS: ReceiptCheckConfig;
export interface ReceiptCheckResult {
    findings: ReceiptCheckFinding[];
    stats: {
        evaluated: number;
        droppedByCap: number;
    };
}
export declare function perUnitPrice(item: {
    quantity?: number | string | null;
    unitPrice?: number | string | null;
    totalPrice?: number | string | null;
}): number;
export declare function median(values: number[]): number;
export declare function groupReceiptLines(lines: ReceiptCheckLine[]): ReceiptCheckLine[];
export declare function checkReceiptPrices(input: {
    lines: ReceiptCheckLine[];
    history: ReceiptCheckHistory[];
    merchant: string;
    currencyCode: string;
    now: Date;
    community?: CommunityBaseline[];
    config?: ReceiptCheckConfig;
}): ReceiptCheckResult;
export declare function resolveReceiptCheckConfig(env: Record<string, string | undefined>): ReceiptCheckConfig;
