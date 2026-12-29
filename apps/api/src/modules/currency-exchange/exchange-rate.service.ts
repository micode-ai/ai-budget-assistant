import { Injectable, Logger } from '@nestjs/common';
import { CacheService } from '../../common/cache/cache.service';

interface CachedRates {
  base: string;
  rates: Record<string, number>;
  fetchedAt: number;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour — freshness window
// Redis keeps the entry far longer than it is "fresh" so a failed refetch can still serve the stale copy.
const STALE_RETENTION_SEC = 7 * 24 * 60 * 60;

export const fxRatesCacheKey = (base: string) => `fx:rates:${base}`;

/** The currencies this provider returns rates for. Anything else has no rate here. */
export const SUPPORTED_RATE_CURRENCIES = ['USD', 'EUR', 'PLN', 'GBP', 'UAH', 'RUB', 'BYN', 'CZK', 'SEK', 'NOK', 'DKK', 'HUF', 'RON', 'CHF', 'BRL'] as const;

/** Exchanges that quote in hundredths, by the code the price feed uses. */
const MINOR_UNITS: Record<string, string> = { GBp: 'GBP', GBX: 'GBP', ZAc: 'ZAR', ZAC: 'ZAR', ILA: 'ILS' };

function pickSupported(all: Record<string, number>): Record<string, number> {
  const rates: Record<string, number> = {};
  for (const currency of SUPPORTED_RATE_CURRENCIES) {
    if (all[currency] !== undefined) rates[currency] = all[currency];
  }
  return rates;
}

function withMinorUnits(all: Record<string, number>): Record<string, number> {
  const rates = { ...all };
  for (const [minor, major] of Object.entries(MINOR_UNITS)) {
    if (all[major] !== undefined) rates[minor] = all[major] * 100;
  }
  return rates;
}

@Injectable()
export class ExchangeRateService {
  private readonly logger = new Logger(ExchangeRateService.name);

  constructor(private readonly cache: CacheService) {}

  async getRates(baseCurrency: string): Promise<{ base: string; rates: Record<string, number>; updatedAt: string }> {
    return this.load(baseCurrency, fxRatesCacheKey(baseCurrency), pickSupported);
  }

  /**
   * Every rate the provider has, for listed assets: a stock can be priced in JPY or CAD, which the app
   * does not offer as an account currency, and in hundredths of a currency (London in pence).
   */
  async getAllRates(baseCurrency: string): Promise<{ base: string; rates: Record<string, number>; updatedAt: string }> {
    return this.load(baseCurrency, `fx:rates-all:${baseCurrency}`, withMinorUnits);
  }

  private async load(
    baseCurrency: string,
    cacheKey: string,
    pick: (rates: Record<string, number>) => Record<string, number>,
  ): Promise<{ base: string; rates: Record<string, number>; updatedAt: string }> {
    // Check cache
    const cached = await this.cache.get<CachedRates>(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return {
        base: cached.base,
        rates: cached.rates,
        updatedAt: new Date(cached.fetchedAt).toISOString(),
      };
    }

    // Fetch from API
    try {
      const response = await fetch(`https://open.er-api.com/v6/latest/${baseCurrency}`);
      if (!response.ok) {
        throw new Error(`Exchange rate API returned ${response.status}`);
      }

      const data = await response.json();
      const rates = pick(data.rates);

      const entry: CachedRates = {
        base: baseCurrency,
        rates,
        fetchedAt: Date.now(),
      };
      await this.cache.set(cacheKey, entry, STALE_RETENTION_SEC);

      return {
        base: baseCurrency,
        rates,
        updatedAt: new Date(entry.fetchedAt).toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to fetch exchange rates: ${error}`);

      // Return cached if available (even if stale)
      if (cached) {
        return {
          base: cached.base,
          rates: cached.rates,
          updatedAt: new Date(cached.fetchedAt).toISOString(),
        };
      }

      throw error;
    }
  }
}
