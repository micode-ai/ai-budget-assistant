import type { UtilityKind, UtilityKindStats, UtilityUnit } from '@budget/shared-types';
export interface UtilityEntry {
    date: Date;
    kind: UtilityKind;
    unit: UtilityUnit;
    consumption: number;
    cost: number | null;
}
export declare const PRICE_NUDGE_THRESHOLD_PCT = 10;
export declare function computeUtilityStats(entries: UtilityEntry[]): UtilityKindStats[];
