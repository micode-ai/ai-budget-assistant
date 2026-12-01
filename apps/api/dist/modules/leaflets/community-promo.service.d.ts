import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { RawLeafletItem } from './leaflet-page.util';
export type PromoContributionOutcome = 'disabled' | 'no_consent' | 'no_notice' | 'no_validity' | 'not_eligible' | 'rate_limited' | 'ok' | 'failed';
export interface ConfirmedPromo {
    key: string;
    chain: string;
    canonicalName: string;
    promoPrice: number;
    currencyCode: string;
    condition: string | null;
    validFrom: string;
    validTo: string;
}
export interface PromoContributionOptions {
    isAdmin?: boolean;
    leafletId?: string;
}
export declare const PROMO_MAX_LABEL_LEN = 64;
export declare const PROMO_MAX_CONDITION_LEN = 80;
export declare class CommunityPromoService {
    private readonly prisma;
    private readonly config;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, cache: CacheService);
    enabled(): boolean;
    private flagOn;
    private salt;
    contributorKeyFor(userId: string): string | null;
    private intEnv;
    contribute(userId: string, chain: string | null, items: RawLeafletItem[], validFrom: string | null, validTo: string | null, opts?: PromoContributionOptions): Promise<PromoContributionOutcome>;
    private admitLeaflet;
    confirmedActive(now: Date): Promise<ConfirmedPromo[]>;
}
