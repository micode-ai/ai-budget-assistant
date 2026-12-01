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
var InflationShieldService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InflationShieldService = void 0;
const common_1 = require("@nestjs/common");
const price_history_service_1 = require("../price-history/price-history.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const safe_to_spend_service_1 = require("./safe-to-spend.service");
const cache_service_1 = require("../../common/cache/cache.service");
const inflation_shield_util_1 = require("./inflation-shield.util");
const inflation_shield_tracking_service_1 = require("./inflation-shield-tracking.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const fx_1 = require("../../common/utils/fx");
function envNum(name, fallback) {
    const v = Number(process.env[name]);
    return Number.isFinite(v) && v > 0 ? v : fallback;
}
let InflationShieldService = InflationShieldService_1 = class InflationShieldService {
    constructor(priceHistory, exchangeRate, safeToSpend, cache, tracking) {
        this.priceHistory = priceHistory;
        this.exchangeRate = exchangeRate;
        this.safeToSpend = safeToSpend;
        this.cache = cache;
        this.tracking = tracking;
        this.logger = new common_1.Logger(InflationShieldService_1.name);
    }
    opts() {
        return {
            minMonthlyRisePct: envNum('SHIELD_MIN_MONTHLY_RISE_PCT', inflation_shield_util_1.SHIELD_DEFAULTS.minMonthlyRisePct),
            minCadenceDays: envNum('SHIELD_MIN_CADENCE_DAYS', inflation_shield_util_1.SHIELD_DEFAULTS.minCadenceDays),
            maxStockWeeks: envNum('SHIELD_MAX_STOCK_WEEKS', inflation_shield_util_1.SHIELD_DEFAULTS.maxStockWeeks),
            maxUnits: envNum('SHIELD_MAX_UNITS', inflation_shield_util_1.SHIELD_DEFAULTS.maxUnits),
            minPoints: envNum('SHIELD_MIN_POINTS', inflation_shield_util_1.SHIELD_DEFAULTS.minPoints),
            horizonWeeks: envNum('SHIELD_HORIZON_WEEKS', inflation_shield_util_1.SHIELD_DEFAULTS.horizonWeeks),
            forecastLookbackWeeks: envNum('SHIELD_FORECAST_LOOKBACK_WEEKS', inflation_shield_util_1.SHIELD_DEFAULTS.forecastLookbackWeeks),
            minSpanDays: envNum('SHIELD_MIN_SPAN_DAYS', inflation_shield_util_1.SHIELD_DEFAULTS.minSpanDays),
        };
    }
    async getShield(accountId, userId, baseCurrency, now = new Date()) {
        const cacheKey = `shield:${accountId}:${baseCurrency}`;
        const cached = await this.cache.get(cacheKey);
        if (cached)
            return cached;
        const trends = await this.priceHistory.getProductTrends(accountId);
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRate, baseCurrency);
        if (rates === null) {
            this.logger.warn(`shield: FX rates unavailable for ${baseCurrency}`);
        }
        const assembled = (0, inflation_shield_util_1.assembleShield)(trends.map((t) => ({
            canonicalName: t.canonicalName,
            currency: t.currency,
            points: t.points,
            purchaseDates: t.purchaseDates,
            currentBestPrice: t.currentBestPrice,
            store: t.latestMerchant ?? null,
        })), baseCurrency, rates, now, this.opts());
        let projectedAvailable = Infinity;
        try {
            const sts = await this.safeToSpend.compute(accountId, userId, baseCurrency);
            projectedAvailable = sts.projectedAvailable;
        }
        catch {
            this.logger.warn('shield: safe-to-spend unavailable; treating stock-up as affordable');
        }
        const items = assembled.items.map((i) => ({
            canonicalName: i.canonicalName,
            monthlyChangePct: i.monthlyChangePct,
            currentPrice: i.currentPrice,
            projectedPrice: i.projectedPrice,
            quantity: i.quantity,
            projectedSaving: i.projectedSaving,
            store: i.store,
            currencyOriginal: i.currencyOriginal,
            affordableToday: i.currentPrice * i.quantity <= projectedAvailable,
        }));
        let savedSoFar = 0;
        let savedSoFarApprox = false;
        try {
            const acted = await this.tracking.getActedRecommendations(accountId);
            for (const a of acted) {
                if (a.currencyCode === baseCurrency) {
                    savedSoFar += a.realizedSaving;
                }
                else if (rates && rates[a.currencyCode] > 0) {
                    savedSoFar += a.realizedSaving / rates[a.currencyCode];
                    savedSoFarApprox = true;
                }
                else {
                    savedSoFarApprox = true;
                }
            }
            savedSoFar = Math.round(savedSoFar * 100) / 100;
        }
        catch {
            savedSoFar = 0;
            savedSoFarApprox = false;
        }
        const result = {
            baseCurrency,
            items,
            basketMonthlyForecastPct: assembled.basketMonthlyForecastPct,
            totalProjectedSaving: assembled.totalProjectedSaving,
            savedSoFar,
            hasEnoughData: assembled.hasEnoughData,
            fxApproximate: assembled.fxApproximate || savedSoFarApprox,
            computedAt: now.toISOString(),
        };
        void this.tracking
            .recordRecommendations(accountId, items.map((i) => ({
            canonicalName: i.canonicalName,
            currentPrice: i.currentPrice,
            projectedPrice: i.projectedPrice,
            quantity: i.quantity,
            projectedSaving: i.projectedSaving,
        })), baseCurrency, now)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'InflationShieldService.recordRecommendations'));
        await this.cache.set(cacheKey, result, 3600);
        return result;
    }
};
exports.InflationShieldService = InflationShieldService;
exports.InflationShieldService = InflationShieldService = InflationShieldService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [price_history_service_1.PriceHistoryService,
        exchange_rate_service_1.ExchangeRateService,
        safe_to_spend_service_1.SafeToSpendService,
        cache_service_1.CacheService,
        inflation_shield_tracking_service_1.InflationShieldTrackingService])
], InflationShieldService);
//# sourceMappingURL=inflation-shield.service.js.map