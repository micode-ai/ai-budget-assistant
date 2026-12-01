import { CacheService } from '../../common/cache/cache.service';
export declare const fxRatesCacheKey: (base: string) => string;
export declare const SUPPORTED_RATE_CURRENCIES: readonly ["USD", "EUR", "PLN", "GBP", "UAH", "RUB", "BYN", "CZK", "SEK", "NOK", "DKK", "HUF", "RON", "CHF", "BRL"];
export declare class ExchangeRateService {
    private readonly cache;
    private readonly logger;
    constructor(cache: CacheService);
    getRates(baseCurrency: string): Promise<{
        base: string;
        rates: Record<string, number>;
        updatedAt: string;
    }>;
}
