import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { PriceHistoryResponse, PriceHistoryProduct, PriceHistoryPeriod, ProductListItem, BasketCompareItem, BasketCompareResponse } from '@budget/shared-types';
import { type ReceiptCheckHistory } from './receipt-check.util';
type Period = PriceHistoryPeriod;
export interface ProductTrendRow {
    canonicalName: string;
    currency: string;
    points: {
        date: string;
        price: number;
    }[];
    purchaseDates: Date[];
    currentBestPrice: number;
    latestMerchant: string;
}
export declare function buildCanonicalNamesFormat(count: number): {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: Record<string, unknown>;
        };
    };
};
export declare class PriceHistoryService {
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    private readonly openai;
    constructor(prisma: PrismaService, cache: CacheService);
    getPriceHistory(accountId: string, period?: Period): Promise<PriceHistoryResponse>;
    getProductTrends(accountId: string): Promise<ProductTrendRow[]>;
    getProductTrendsFor(accountId: string, canonicalNames: string[], merchantNormalized: string, since: Date, currencyCode: string, excludeExpenseId?: string): Promise<ReceiptCheckHistory[]>;
    getBasketComparison(accountId: string, items: BasketCompareItem[], origin?: {
        lat: number;
        lng: number;
    }): Promise<BasketCompareResponse>;
    listProducts(accountId: string): Promise<ProductListItem[]>;
    getProductDetail(accountId: string, canonicalName: string): Promise<PriceHistoryProduct>;
    upsertAlias(accountId: string, rawName: string, canonicalName: string): Promise<void>;
    deleteAlias(accountId: string, rawName: string): Promise<void>;
    ignoreProduct(accountId: string, rawName: string): Promise<void>;
    deletePricePoint(accountId: string, itemId: string): Promise<void>;
    mergeProducts(accountId: string, rawNames: string[], canonicalName: string): Promise<void>;
    backfillWithAi(accountId: string): Promise<{
        updatedCount: number;
    }>;
    getBasketRows(accountId: string): Promise<{
        resolvedName: string;
        date: Date;
        unitPrice: number;
        currency: string;
    }[]>;
    private invalidatePriceHistoryCache;
    private fetchRows;
    private getAliasMap;
    private resolveMajorityCurrency;
    private lastDayOfMonthNBack;
    private computeInflationIndex;
    private extractCanonicalNames;
}
export {};
