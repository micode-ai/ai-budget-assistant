export interface FxRateProvider {
    getRates(baseCurrency: string): Promise<{
        rates: Record<string, number>;
    }>;
}
export declare function getRatesSafe(provider: FxRateProvider, base: string): Promise<Record<string, number> | null>;
export declare function convertAmount(amount: number, from: string, base: string, rates: Record<string, number> | null): number | null;
export declare function unitRate(from: string, base: string, rates: Record<string, number> | null): number | null;
export declare function applyUnitRate(amount: number, rate: number): number;
