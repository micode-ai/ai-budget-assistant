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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommunityPriceController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const community_price_service_1 = require("./community-price.service");
const community_price_throttler_guard_1 = require("./community-price-throttler.guard");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
let CommunityPriceController = class CommunityPriceController {
    constructor(service) {
        this.service = service;
    }
    async getPrices(product, region, period) {
        const p = period === '4w' ? '4w' : '1w';
        return this.service.getCommunityPrices((product ?? '').toString(), region ? region.toString() : null, p);
    }
    async search(q) {
        return this.service.searchProducts((q ?? '').toString());
    }
    async map(product, region, period) {
        const p = period === '4w' ? '4w' : '1w';
        return this.service.getCommunityMap((product ?? '').toString(), region ? region.toString() : null, p);
    }
};
exports.CommunityPriceController = CommunityPriceController;
__decorate([
    (0, common_1.Get)(),
    (0, common_1.UseGuards)(community_price_throttler_guard_1.CommunityPriceThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 60, ttl: 60_000 } }),
    __param(0, (0, common_1.Query)('product')),
    __param(1, (0, common_1.Query)('region')),
    __param(2, (0, common_1.Query)('period')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], CommunityPriceController.prototype, "getPrices", null);
__decorate([
    (0, common_1.Get)('products'),
    (0, common_1.UseGuards)(community_price_throttler_guard_1.CommunityPriceThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 60, ttl: 60_000 } }),
    __param(0, (0, common_1.Query)('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CommunityPriceController.prototype, "search", null);
__decorate([
    (0, common_1.Get)('map'),
    (0, common_1.UseGuards)(community_price_throttler_guard_1.CommunityPriceThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 60, ttl: 60_000 } }),
    __param(0, (0, common_1.Query)('product')),
    __param(1, (0, common_1.Query)('region')),
    __param(2, (0, common_1.Query)('period')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], CommunityPriceController.prototype, "map", null);
exports.CommunityPriceController = CommunityPriceController = __decorate([
    (0, common_1.Controller)('price-history/community'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [community_price_service_1.CommunityPriceService])
], CommunityPriceController);
//# sourceMappingURL=community-price.controller.js.map