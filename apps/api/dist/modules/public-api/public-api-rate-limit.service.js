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
var PublicApiRateLimitService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicApiRateLimitService = exports.PUBLIC_API_RATE_LIMITS = void 0;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../common/cache/cache.service");
const public_api_error_1 = require("./public-api-error");
exports.PUBLIC_API_RATE_LIMITS = { perGrant: 120, perClient: 1200, windowMs: 60_000 };
let PublicApiRateLimitService = PublicApiRateLimitService_1 = class PublicApiRateLimitService {
    constructor(cache) {
        this.cache = cache;
        this.logger = new common_1.Logger(PublicApiRateLimitService_1.name);
    }
    async check(grantId, clientDbId, overrides) {
        const grantLimit = positiveOr(overrides.perGrant, exports.PUBLIC_API_RATE_LIMITS.perGrant);
        const clientLimit = positiveOr(overrides.perClient, exports.PUBLIC_API_RATE_LIMITS.perClient);
        const windowMs = exports.PUBLIC_API_RATE_LIMITS.windowMs;
        try {
            const g = await this.cache.incrementWindowWithTtl(`pa:g:${grantId}`, windowMs);
            if (g.hits > grantLimit)
                return { limit: grantLimit, remaining: 0, retryAfterSec: toSec(g.ttlMs) };
            const c = await this.cache.incrementWindowWithTtl(`pa:c:${clientDbId}`, windowMs);
            if (c.hits > clientLimit)
                return { limit: clientLimit, remaining: 0, retryAfterSec: toSec(c.ttlMs) };
            const grantLeft = grantLimit - g.hits;
            const clientLeft = clientLimit - c.hits;
            return grantLeft <= clientLeft ? { limit: grantLimit, remaining: grantLeft } : { limit: clientLimit, remaining: clientLeft };
        }
        catch (e) {
            this.logger.warn(`public API rate-limit counter failed: ${e.message}`);
            throw new public_api_error_1.PublicApiError(503, 'unavailable', 'The service is temporarily unavailable. Retry shortly.');
        }
    }
};
exports.PublicApiRateLimitService = PublicApiRateLimitService;
exports.PublicApiRateLimitService = PublicApiRateLimitService = PublicApiRateLimitService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [cache_service_1.CacheService])
], PublicApiRateLimitService);
function positiveOr(v, fallback) {
    return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : fallback;
}
function toSec(ms) {
    return Math.max(1, Math.ceil(ms / 1000));
}
//# sourceMappingURL=public-api-rate-limit.service.js.map