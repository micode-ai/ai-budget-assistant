import type { CoicopDivision, RealSalaryBreakdownRow } from '@budget/shared-types';
export declare const RECEIPT_MIN_PRODUCTS = 10;
export declare const RECEIPT_MAX_GAP_PP = 10;
export declare const RECEIPT_MAX_ABS_PCT = 30;
export interface SpendByDivision {
    division: CoicopDivision;
    amount: number;
}
export interface InflationInputs {
    spend: SpendByDivision[];
    officialRates: Partial<Record<CoicopDivision, number>>;
    receiptIndexPct: number | null;
    receiptProductCount: number;
}
export declare function round1(x: number): number;
export declare function computePersonalInflation(i: InflationInputs): {
    inflationPct: number;
    breakdown: RealSalaryBreakdownRow[];
    topDrivers: CoicopDivision[];
} | null;
export declare function annualiseHalfYearPct(pct: number | null): number | null;
export declare function realChange(nominalPct: number, inflationPct: number): {
    realChangePct: number;
    requiredRaisePct: number;
};
