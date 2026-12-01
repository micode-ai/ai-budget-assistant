export declare const HISTORY_PERIODS: readonly [3, 6, 12, 24, 0];
export type HistoryPeriod = (typeof HISTORY_PERIODS)[number];
export declare const COST_KINDS: readonly ["fuel", "service", "insurance", "parking", "tax", "other"];
export interface HistoryFuelInput {
    expenseId: string;
    clientId: string | null;
    date: Date;
    amount: number;
    currencyCode: string;
    amountBase: number | null;
    merchant: string | null;
    description: string | null;
    liters: number;
    odometerKm: number;
    isFullTank: boolean;
}
export interface HistoryCostInput {
    expenseId: string;
    clientId: string | null;
    date: Date;
    amount: number;
    currencyCode: string;
    amountBase: number | null;
    merchant: string | null;
    description: string | null;
    kind: string;
}
export interface VehicleHistoryItem {
    expenseId: string;
    clientId: string | null;
    date: string;
    kind: string;
    amount: number;
    currencyCode: string;
    amountBase: number | null;
    merchant: string | null;
    description: string | null;
    liters?: number;
    odometerKm?: number;
    isFullTank?: boolean;
}
export interface VehicleHistory {
    months: number;
    from: string | null;
    total: number;
    perMonth: number;
    byKind: Record<string, number>;
    km: number;
    costPerKm: number | null;
    consumptionLPer100Km: number | null;
    monthly: {
        month: string;
        total: number;
        byKind: Record<string, number>;
    }[];
    consumption: {
        date: string;
        lPer100Km: number;
        costPer100Km: number;
    }[];
    items: VehicleHistoryItem[];
}
export declare function windowStart(now: Date, months: number): Date;
export declare function computeVehicleHistory(fuel: HistoryFuelInput[], costs: HistoryCostInput[], months: number, now?: Date): VehicleHistory;
