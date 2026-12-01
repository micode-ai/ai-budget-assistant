import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { CacheService } from '../../common/cache/cache.service';
import { PriceHistoryService } from '../price-history/price-history.service';
import { StreakService } from '../gamification/streak.service';
import type { WrappedResponse } from '@budget/shared-types';
export declare function wrappedCacheKey(accountId: string, baseCurrency: string, year: number, month?: number, anchorDay?: number | null): string;
export declare class WrappedService {
    private readonly prisma;
    private readonly exchangeRateService;
    private readonly cacheService;
    private readonly priceHistoryService;
    private readonly streakService;
    private readonly logger;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService, cacheService: CacheService, priceHistoryService: PriceHistoryService, streakService: StreakService);
    getWrapped(accountId: string, userId: string, baseCurrency: string, year: number): Promise<WrappedResponse>;
    getMonthlyWrapped(accountId: string, userId: string, baseCurrency: string, year: number, month: number, anchorDay?: number | null): Promise<WrappedResponse>;
    private computeMonthly;
    private emptyResponse;
    private compute;
}
