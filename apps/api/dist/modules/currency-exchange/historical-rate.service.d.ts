import { CacheService } from '../../common/cache/cache.service';
export type EurRates = Record<string, number>;
export declare function historicalRateCacheKey(month: string): string;
export declare function lastDayOfMonth(month: string): string;
export declare class HistoricalRateService {
    private readonly cache;
    private readonly logger;
    constructor(cache: CacheService);
    getMonthEndRates(months: string[]): Promise<Record<string, EurRates>>;
    private ratesFor;
}
