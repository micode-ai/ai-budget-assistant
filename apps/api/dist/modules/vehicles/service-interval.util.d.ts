export declare const RATE_WINDOW_DAYS = 60;
export declare const MIN_RATE_SPAN_DAYS = 7;
export interface OdometerReading {
    date: Date;
    odometerKm: number;
}
export interface ServiceForecast {
    targetKm: number;
    latestKm: number;
    estimatedKm: number;
    remainingKm: number;
    daysLeft: number | null;
    kmPerDay: number | null;
}
export interface ServiceForecastInput {
    intervalKm: number | null;
    lastServiceKm: number | null;
    legacyTargetKm: number | null;
    readings: OdometerReading[];
    today: Date;
}
export declare function serviceTargetKm(i: Pick<ServiceForecastInput, 'intervalKm' | 'lastServiceKm' | 'legacyTargetKm'>): number | null;
export declare function kmPerDay(readings: OdometerReading[], today: Date): number | null;
export declare function serviceForecast(input: ServiceForecastInput): ServiceForecast | null;
