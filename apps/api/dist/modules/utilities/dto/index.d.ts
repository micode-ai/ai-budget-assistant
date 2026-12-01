export declare const UTILITY_KINDS: readonly ["electricity", "gas", "water", "heating"];
export declare const UTILITY_UNITS: readonly ["kwh", "m3", "gj"];
export declare class UpsertUtilityReadingDto {
    kind: (typeof UTILITY_KINDS)[number];
    consumption: number;
    unit: (typeof UTILITY_UNITS)[number];
    propertyLabel?: string | null;
}
