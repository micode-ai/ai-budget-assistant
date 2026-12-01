import { CacheService } from '../../common/cache/cache.service';
export declare const PUBLIC_API_RATE_LIMITS: {
    readonly perGrant: 120;
    readonly perClient: 1200;
    readonly windowMs: 60000;
};
export interface PublicApiRateLimitOverrides {
    perGrant?: number | null;
    perClient?: number | null;
}
export interface PublicApiRateLimitResult {
    limit: number;
    remaining: number;
    retryAfterSec?: number;
}
export declare class PublicApiRateLimitService {
    private readonly cache;
    private readonly logger;
    constructor(cache: CacheService);
    check(grantId: string, clientDbId: string, overrides: PublicApiRateLimitOverrides): Promise<PublicApiRateLimitResult>;
}
