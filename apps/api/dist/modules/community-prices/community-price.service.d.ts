import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { GeocodingService } from '../ai/services/geocoding.service';
import type { CommunityPriceResponse, CommunityPricePeriod, CommunityProductSearchItem, CommunityPriceMapPoint } from '@budget/shared-types';
import type { CommunityBaseline } from '../price-history/receipt-check.util';
export interface AttestedLineInput {
    canonicalName: string | null | undefined;
    quantity: number | string;
    totalPrice: number | string;
}
export type ContributionOutcome = 'contributed' | 'disabled' | 'no_attestation' | 'bad_attestation' | 'too_old' | 'no_consent' | 'no_expense' | 'encrypted' | 'no_lines' | 'not_eligible' | 'already_seen' | 'rate_limited' | 'failed';
export declare class CommunityPriceService implements OnModuleInit {
    private readonly prisma;
    private readonly config;
    private readonly geocoding;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, geocoding: GeocodingService, cache: CacheService);
    onModuleInit(): void;
    private salt;
    private getK;
    private intEnv;
    readEnabled(): boolean;
    private readFlagOn;
    private correlationEnabled;
    private aggOptions;
    private windows;
    private buildClusterMap;
    getCommunityPrices(product: string, region: string | null, period: CommunityPricePeriod): Promise<CommunityPriceResponse>;
    searchProducts(q: string): Promise<CommunityProductSearchItem[]>;
    getCommunityMap(product: string, region: string | null, period: CommunityPricePeriod): Promise<CommunityPriceMapPoint[]>;
    getStoreBaselines(userId: string, canonicalNames: string[], merchantNormalized: string, lat: number, lng: number, currency: string): Promise<CommunityBaseline[]>;
    recordContribution(accountId: string, userId: string, expenseId: string, scanAttestation?: string | null): Promise<void>;
    contributeRescannedReceipt(accountId: string, userId: string, expenseId: string, scanAttestation: string, serverLines: AttestedLineInput[]): Promise<ContributionOutcome>;
    private contribute;
    private recordPinCandidate;
    private getIgnoredNames;
}
