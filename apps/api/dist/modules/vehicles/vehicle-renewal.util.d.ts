export declare const RENEWAL_KINDS: readonly ["insurance", "inspection", "service"];
export type RenewalKind = (typeof RENEWAL_KINDS)[number];
export declare const REMINDER_DAYS: readonly [14, 2];
export declare const ODOMETER_NUDGE_KM = 500;
export interface RenewalVehicle {
    nextInsuranceDate: Date | null;
    nextInspectionDate: Date | null;
    nextServiceDate: Date | null;
}
export declare function daysUntil(date: Date, today: Date): number;
export declare function dueRenewals(v: RenewalVehicle, today: Date): {
    kind: RenewalKind;
    days: number;
}[];
export declare function odometerNudgeDue(target: number | null, latestKm: number | null, nudgedFor: number | null): boolean;
export declare function rollForwardYear(date: Date): Date;
