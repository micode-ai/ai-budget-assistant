export interface TrendForecast {
    monthlyChangePct: number;
    direction: 'rising' | 'falling' | 'flat';
    weeksObserved: number;
    hasSignal: boolean;
}
export declare function forecastProductTrend(points: {
    date: string;
    price: number;
}[], now: Date, opts?: {
    lookbackWeeks?: number;
    minSpanDays?: number;
    flatThresholdPct?: number;
}): TrendForecast;
export declare function estimateCadenceDays(purchaseDates: Date[]): number | null;
export interface StockpileVerdict {
    ok: boolean;
    maxStockWeeks: number;
    reason: 'ok' | 'unknown_cadence' | 'perishable_short_cadence';
}
export declare function isStockpileable(cadenceDays: number | null, opts?: {
    minCadenceDays?: number;
    maxStockWeeks?: number;
}): StockpileVerdict;
export interface StockRecommendation {
    quantity: number;
    projectedPrice: number;
    projectedSaving: number;
}
export declare function recommendStockUp(input: {
    cadenceDays: number;
    monthlyChangePct: number;
    horizonWeeks: number;
    currentBestPrice: number;
    maxStockWeeks: number;
    maxUnits: number;
}): StockRecommendation;
export interface ShieldProductInput {
    canonicalName: string;
    currency: string;
    points: {
        date: string;
        price: number;
    }[];
    purchaseDates: Date[];
    currentBestPrice: number;
    store: string | null;
}
export interface AssembledShieldItem {
    canonicalName: string;
    monthlyChangePct: number;
    currentPrice: number;
    projectedPrice: number;
    quantity: number;
    projectedSaving: number;
    store: string | null;
    currencyOriginal: string;
}
export interface AssembledShield {
    items: AssembledShieldItem[];
    basketMonthlyForecastPct: number | null;
    totalProjectedSaving: number;
    hasEnoughData: boolean;
    fxApproximate: boolean;
}
export interface ShieldOpts {
    minMonthlyRisePct: number;
    minCadenceDays: number;
    maxStockWeeks: number;
    maxUnits: number;
    minPoints: number;
    horizonWeeks: number;
    forecastLookbackWeeks: number;
    minSpanDays: number;
}
export declare const SHIELD_DEFAULTS: ShieldOpts;
export declare function assembleShield(products: ShieldProductInput[], baseCurrency: string, rates: Record<string, number> | null, now: Date, opts?: ShieldOpts): AssembledShield;
