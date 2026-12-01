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
exports.PriceHistoryController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const subscription_tier_guard_1 = require("../subscriptions/guards/subscription-tier.guard");
const require_tier_decorator_1 = require("../subscriptions/decorators/require-tier.decorator");
const price_history_service_1 = require("./price-history.service");
const dto_1 = require("./dto");
let PriceHistoryController = class PriceHistoryController {
    constructor(priceHistoryService) {
        this.priceHistoryService = priceHistoryService;
    }
    getPriceHistory(req, period = '6m') {
        const p = ['3m', '6m', '12m', 'all'].includes(period) ? period : '6m';
        return this.priceHistoryService.getPriceHistory(req.accountId, p);
    }
    listProducts(req) {
        return this.priceHistoryService.listProducts(req.accountId);
    }
    getProductDetail(req, canonicalName) {
        return this.priceHistoryService.getProductDetail(req.accountId, canonicalName);
    }
    upsertAlias(req, dto) {
        return this.priceHistoryService.upsertAlias(req.accountId, dto.rawName, dto.canonicalName);
    }
    deleteAlias(req, rawName) {
        return this.priceHistoryService.deleteAlias(req.accountId, rawName);
    }
    ignoreProduct(req, rawName) {
        return this.priceHistoryService.ignoreProduct(req.accountId, rawName);
    }
    mergeProducts(req, dto) {
        return this.priceHistoryService.mergeProducts(req.accountId, dto.rawNames, dto.canonicalName);
    }
    deletePricePoint(req, itemId) {
        return this.priceHistoryService.deletePricePoint(req.accountId, itemId);
    }
    backfillWithAi(req) {
        return this.priceHistoryService.backfillWithAi(req.accountId);
    }
    compareBasket(req, dto) {
        const origin = dto.lat != null && dto.lng != null ? { lat: dto.lat, lng: dto.lng } : undefined;
        return this.priceHistoryService.getBasketComparison(req.accountId, dto.items, origin);
    }
};
exports.PriceHistoryController = PriceHistoryController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('period')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "getPriceHistory", null);
__decorate([
    (0, common_1.Get)('products'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "listProducts", null);
__decorate([
    (0, common_1.Get)('products/:canonicalName/detail'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('canonicalName')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "getProductDetail", null);
__decorate([
    (0, common_1.Patch)('products/alias'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.UpsertAliasDto]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "upsertAlias", null);
__decorate([
    (0, common_1.Delete)('products/alias/:rawName'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('rawName')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "deleteAlias", null);
__decorate([
    (0, common_1.Post)('products/ignore/:rawName'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('rawName')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "ignoreProduct", null);
__decorate([
    (0, common_1.Post)('products/merge'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.MergeProductsDto]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "mergeProducts", null);
__decorate([
    (0, common_1.Delete)('price-points/:itemId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('itemId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "deletePricePoint", null);
__decorate([
    (0, common_1.Post)('products/backfill-ai'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "backfillWithAi", null);
__decorate([
    (0, common_1.Post)('basket'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.BasketCompareRequestDto]),
    __metadata("design:returntype", void 0)
], PriceHistoryController.prototype, "compareBasket", null);
exports.PriceHistoryController = PriceHistoryController = __decorate([
    (0, common_1.Controller)('price-history'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [price_history_service_1.PriceHistoryService])
], PriceHistoryController);
//# sourceMappingURL=price-history.controller.js.map