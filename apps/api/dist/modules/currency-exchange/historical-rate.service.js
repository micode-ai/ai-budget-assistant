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
var HistoricalRateService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HistoricalRateService = void 0;
exports.historicalRateCacheKey = historicalRateCacheKey;
exports.lastDayOfMonth = lastDayOfMonth;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../common/cache/cache.service");
const SOURCE = 'https://api.frankfurter.dev/v1';
const CACHE_TTL_SEC = 90 * 24 * 60 * 60;
const FETCH_TIMEOUT_MS = 5000;
function historicalRateCacheKey(month) {
    return `fxh:EUR:${month}`;
}
function lastDayOfMonth(month) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m, 0));
    return d.toISOString().slice(0, 10);
}
let HistoricalRateService = HistoricalRateService_1 = class HistoricalRateService {
    constructor(cache) {
        this.cache = cache;
        this.logger = new common_1.Logger(HistoricalRateService_1.name);
    }
    async getMonthEndRates(months) {
        const out = {};
        await Promise.all(months.map(async (month) => {
            const rates = await this.ratesFor(month);
            if (rates)
                out[month] = rates;
        }));
        return out;
    }
    async ratesFor(month) {
        const key = historicalRateCacheKey(month);
        const cached = await this.cache.get(key);
        if (cached)
            return cached;
        try {
            const res = await fetch(`${SOURCE}/${lastDayOfMonth(month)}?base=EUR`, {
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            const body = (await res.json());
            if (!body.rates || Object.keys(body.rates).length === 0)
                throw new Error('empty rates');
            const rates = { ...body.rates, EUR: 1 };
            await this.cache.set(key, rates, CACHE_TTL_SEC);
            return rates;
        }
        catch (err) {
            this.logger.warn(`Month-end rates for ${month} unavailable: ${err.message}`);
            return null;
        }
    }
};
exports.HistoricalRateService = HistoricalRateService;
exports.HistoricalRateService = HistoricalRateService = HistoricalRateService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [cache_service_1.CacheService])
], HistoricalRateService);
//# sourceMappingURL=historical-rate.service.js.map