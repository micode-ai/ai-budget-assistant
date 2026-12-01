export interface FuelEntry {
    date: Date;
    odometerKm: number;
    liters: number;
    amount: number;
    isFullTank: boolean;
}
export interface FuelSeriesPoint {
    date: string;
    lPer100Km: number;
    costPer100Km: number;
    km?: number;
    liters?: number;
}
export interface VehicleStats {
    consumptionLPer100Km: number | null;
    costPerKm: number | null;
    costPer100Km: number | null;
    totalKm: number;
    lastPricePerLiter: number | null;
    fillUps: number;
    series: FuelSeriesPoint[];
}
export declare function computeFuelStats(entries: FuelEntry[]): VehicleStats;
