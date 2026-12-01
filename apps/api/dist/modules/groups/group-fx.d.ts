import type { ShareType } from '../expenses/trip-share-calculator';
import { type RawGroupShare, type ResolvedGroupShare } from './group-ledger';
export declare const GROUP_AMOUNT_MIN = 0.01;
export declare const GROUP_AMOUNT_MAX = 1000000;
export declare const FX_RATE_MAX = 1000000;
export type FxRateSource = 'provider' | 'manual';
export interface GroupExpenseFxColumns {
    originalAmount: number | null;
    originalCurrency: string | null;
    fxRate: number | null;
    fxRateSource: FxRateSource | null;
    fxRateAt: Date | null;
}
export declare const NO_FX: GroupExpenseFxColumns;
export declare function isAllowedEntryCurrency(code: unknown, groupCurrency: string): code is string;
export declare function entryCurrencyOptions(groupCurrency: string): string[];
export declare function isValidManualRate(rate: unknown): rate is number;
export type ConversionResult = {
    ok: true;
    amount: number;
    fx: GroupExpenseFxColumns;
} | {
    ok: false;
    reason: 'out_of_range';
};
export declare function convertAtRate(entryAmount: number, entryCurrency: string, groupCurrency: string, rate: number, source: FxRateSource, at: Date): ConversionResult;
export declare function resolveConvertedShares(convertedAmount: number, originalAmount: number | null, splitType: ShareType, raw: RawGroupShare[]): ResolvedGroupShare[];
export type EditFxPlan = {
    kind: 'keep';
} | {
    kind: 'group';
    entryAmount: number;
} | {
    kind: 'reuse';
    entryAmount: number;
} | {
    kind: 'manual';
    entryAmount: number;
    currency: string;
    rate: number;
} | {
    kind: 'provider';
    entryAmount: number;
    currency: string;
};
export declare function planExpenseFxEdit(stored: {
    amount: number;
    originalAmount: number | null;
    originalCurrency: string | null;
    fxRate: number | null;
}, groupCurrency: string, dto: {
    amount?: number;
    currencyCode?: string;
    fxRate?: number;
}): EditFxPlan;
