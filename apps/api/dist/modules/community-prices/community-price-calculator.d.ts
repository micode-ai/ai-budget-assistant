import type { CommunityPriceStore } from '@budget/shared-types';
export declare const DEFAULT_K_ANONYMITY = 5;
export declare const DEFAULT_MIN_TRUSTED = 2;
export declare const DEFAULT_CHEAPEST_MAX_DROP_PCT = 30;
export interface CommunityObservationRow {
    merchantNormalized: string;
    price: number;
    currencyCode: string;
    contributorKey: string;
    weekStart?: string;
    ingestWeek?: string;
    trusted?: boolean;
}
export interface CommunityAggOptions {
    k: number;
    minTrusted: number;
    minWeeks: number;
    displayFromWeek?: string;
    clusterMap?: Map<string, string> | null;
    cheapestMaxDropPct: number;
}
export declare const DEFAULT_AGG_OPTIONS: CommunityAggOptions;
export declare function bucketContributorCount(n: number): number;
export interface CellResult {
    medianPrice: number;
    receiptCount: number;
    clusterCount: number;
    badgeEligible: boolean;
}
export declare function evaluateCommunityCell(group: CommunityObservationRow[], opts: CommunityAggOptions): CellResult | null;
export declare function aggregateCommunityPrices(rows: CommunityObservationRow[], options?: Partial<CommunityAggOptions>): {
    currency: string;
    stores: CommunityPriceStore[];
};
export interface CommunityMapRow extends CommunityObservationRow {
    region: string;
}
export interface CommunityMapAgg {
    merchantNormalized: string;
    merchantName: string;
    region: string;
    medianPrice: number;
    currencyCode: string;
    receiptCount: number;
    badgeEligible: boolean;
}
export declare function aggregateCommunityMap(rows: CommunityMapRow[], options?: Partial<CommunityAggOptions>): CommunityMapAgg[];
