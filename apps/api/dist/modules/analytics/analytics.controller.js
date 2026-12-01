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
exports.AnalyticsController = void 0;
const common_1 = require("@nestjs/common");
const analytics_service_1 = require("./analytics.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const ALL_TIME_START = '2000-01-01';
let AnalyticsController = class AnalyticsController {
    constructor(analyticsService) {
        this.analyticsService = analyticsService;
    }
    async getSummary(req, startDate, endDate) {
        return this.analyticsService.getSummary(req.accountId, new Date(startDate), new Date(endDate));
    }
    async getItemBreakdown(req, startDate, endDate) {
        return this.analyticsService.getItemBreakdown(req.accountId, new Date(startDate), new Date(endDate));
    }
    async getTrends(req, startDate, endDate) {
        return this.analyticsService.getTrends(req.accountId, new Date(startDate), new Date(endDate));
    }
    async getDrillDown(req, body) {
        return this.analyticsService.getDrillDown(req.accountId, body.level, new Date(body.startDate), new Date(body.endDate), body.parentId, body.currencyCode, body.locale, req.user.timezone);
    }
    async getByTag(req, startDate, endDate) {
        return this.analyticsService.getTagBreakdown(req.accountId, new Date(startDate), new Date(endDate));
    }
    async getByProject(req) {
        return this.analyticsService.getProjectBreakdown(req.accountId);
    }
    async getSavingsDetail(req, kind, startDate, endDate) {
        if (kind !== 'discount' && kind !== 'deposit') {
            throw new common_1.BadRequestException('kind must be "discount" or "deposit"');
        }
        const savingsKind = kind;
        const start = new Date(startDate || ALL_TIME_START);
        const end = new Date(endDate || new Date().toISOString().slice(0, 10));
        const baseCurrency = req.user.currencyCode || 'USD';
        return savingsKind === 'deposit'
            ? this.analyticsService.getDepositSummary(req.accountId, baseCurrency, start, end)
            : this.analyticsService.getDiscountSummary(req.accountId, baseCurrency, start, end);
    }
};
exports.AnalyticsController = AnalyticsController;
__decorate([
    (0, common_1.Get)('summary'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('startDate')),
    __param(2, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getSummary", null);
__decorate([
    (0, common_1.Get)('items'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('startDate')),
    __param(2, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getItemBreakdown", null);
__decorate([
    (0, common_1.Get)('trends'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('startDate')),
    __param(2, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getTrends", null);
__decorate([
    (0, common_1.Post)('drill-down'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getDrillDown", null);
__decorate([
    (0, common_1.Get)('by-tag'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('startDate')),
    __param(2, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getByTag", null);
__decorate([
    (0, common_1.Get)('by-project'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getByProject", null);
__decorate([
    (0, common_1.Get)('savings-detail'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('kind')),
    __param(2, (0, common_1.Query)('startDate')),
    __param(3, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getSavingsDetail", null);
exports.AnalyticsController = AnalyticsController = __decorate([
    (0, common_1.Controller)('analytics'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [analytics_service_1.AnalyticsService])
], AnalyticsController);
//# sourceMappingURL=analytics.controller.js.map