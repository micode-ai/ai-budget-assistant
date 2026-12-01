import { PrismaService } from '../../database/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { CacheService } from '../../common/cache/cache.service';
import type { CashFlowForecastResponse } from '@budget/shared-types';
export declare const FORECAST_DAYS = 30;
export declare function cashFlowForecastCacheKey(accountId: string, baseCurrency: string): string;
export declare class CashFlowForecastService {
    private readonly prisma;
    private readonly walletService;
    private readonly exchangeRateService;
    private readonly cacheService;
    constructor(prisma: PrismaService, walletService: WalletService, exchangeRateService: ExchangeRateService, cacheService: CacheService);
    getForecast(accountId: string, baseCurrency: string): Promise<CashFlowForecastResponse>;
    compute(accountId: string, base: string, now: Date): Promise<CashFlowForecastResponse>;
}
