import type { CoicopDivision } from '@budget/shared-types';
export interface OfficialRateRow {
    country: string;
    division: CoicopDivision;
    month: string;
    annualRatePct: number;
}
export declare const EUROSTAT_URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/";
export declare function parseJsonStat(body: unknown): OfficialRateRow[];
export declare class EurostatClient {
    fetchLatest(fetchImpl?: typeof fetch): Promise<OfficialRateRow[]>;
}
