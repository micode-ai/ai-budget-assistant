"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ExchangeRateService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExchangeRateService = exports.SUPPORTED_RATE_CURRENCIES = exports.fxRatesCacheKey = void 0;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../common/cache/cache.service");
const CACHE_TTL_MS = 60 * 60 * 1000;
const STALE_RETENTION_SEC = 7 * 24 * 60 * 60;
const fxRatesCacheKey = (base) => `fx:rates:${base}`;
exports.fxRatesCacheKey = fxRatesCacheKey;
exports.SUPPORTED_RATE_CURRENCIES = ['USD', 'EUR', 'PLN', 'GBP', 'UAH', 'RUB', 'BYN', 'CZK', 'SEK', 'NOK', 'DKK', 'HUF', 'RON', 'CHF', 'BRL'];
let ExchangeRateService = ExchangeRateService_1 = class ExchangeRateService {
    constructor(cache) {
        this.cache = cache;
        this.logger = new common_1.Logger(ExchangeRateService_1.name);
    }
    async getRates(baseCurrency) {
        const cached = await this.cache.get((0, exports.fxRatesCacheKey)(baseCurrency));
        if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
            return {
                base: cached.base,
                rates: cached.rates,
                updatedAt: new Date(cached.fetchedAt).toISOString(),
            };
        }
        try {
            const response = await fetch(`https://open.er-api.com/v6/latest/${baseCurrency}`);
            if (!response.ok) {
                throw new Error(`Exchange rate API returned ${response.status}`);
            }
            const data = await response.json();
            const supportedCurrencies = exports.SUPPORTED_RATE_CURRENCIES;
            const rates = {};
            for (const currency of supportedCurrencies) {
                if (data.rates[currency] !== undefined) {
                    rates[currency] = data.rates[currency];
                }
            }
            const entry = {
                base: baseCurrency,
                rates,
                fetchedAt: Date.now(),
            };
            await this.cache.set((0, exports.fxRatesCacheKey)(baseCurrency), entry, STALE_RETENTION_SEC);
            return {
                base: baseCurrency,
                rates,
                updatedAt: new Date(entry.fetchedAt).toISOString(),
            };
        }
        catch (error) {
            this.logger.error(`Failed to fetch exchange rates: ${error}`);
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
};
exports.ExchangeRateService = ExchangeRateService;
exports.ExchangeRateService = ExchangeRateService = ExchangeRateService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [cache_service_1.CacheService])
], ExchangeRateService);
//# sourceMappingURL=exchange-rate.service.js.map