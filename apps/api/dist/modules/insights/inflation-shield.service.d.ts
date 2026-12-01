import { PriceHistoryService } from '../price-history/price-history.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { SafeToSpendService } from './safe-to-spend.service';
import { CacheService } from '../../common/cache/cache.service';
import { InflationShieldTrackingService } from './inflation-shield-tracking.service';
import type { InflationShieldResponse } from '@budget/shared-types';
export declare class InflationShieldService {
    private readonly priceHistory;
    private readonly exchangeRate;
    private readonly safeToSpend;
    private readonly cache;
    private readonly tracking;
    private readonly logger;
    constructor(priceHistory: PriceHistoryService, exchangeRate: ExchangeRateService, safeToSpend: SafeToSpendService, cache: CacheService, tracking: InflationShieldTrackingService);
    private opts;
    getShield(accountId: string, userId: string, baseCurrency: string, now?: Date): Promise<InflationShieldResponse>;
}
