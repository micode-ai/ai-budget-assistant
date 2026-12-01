import type { CoicopDivision } from '@budget/shared-types';
export declare const DIVISIONS: readonly CoicopDivision[];
export declare function isDivision(x: unknown): x is CoicopDivision;
export declare function divisionForSeedIcon(icon: string | null | undefined): CoicopDivision | null;
export declare const EUROSTAT_COUNTRIES: readonly string[];
export declare function isEurostatCountry(x: unknown): x is string;
export declare function countryFromTimezone(tz: string | null | undefined): string | null;
export declare function divisionLabel(division: CoicopDivision, lang: string): string;
