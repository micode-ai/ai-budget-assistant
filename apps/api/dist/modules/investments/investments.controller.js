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
exports.InvestmentsController = void 0;
const common_1 = require("@nestjs/common");
const investments_service_1 = require("./investments.service");
const investment_insights_service_1 = require("./investment-insights.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const dto_1 = require("./dto");
let InvestmentsController = class InvestmentsController {
    constructor(investmentsService, investmentInsightsService) {
        this.investmentsService = investmentsService;
        this.investmentInsightsService = investmentInsightsService;
    }
    async searchAssets(query) {
        return this.investmentsService.searchAssets(query || '');
    }
    async getHoldings(req) {
        return this.investmentsService.getHoldings(req.accountId);
    }
    async createHolding(req, dto) {
        return this.investmentsService.createHolding(req.accountId, req.user.id, dto);
    }
    async removeHolding(req, id) {
        return this.investmentsService.removeHolding(req.accountId, id);
    }
    async getTransactions(req, holdingId) {
        return this.investmentsService.getTransactions(req.accountId, holdingId);
    }
    async createTransaction(req, dto) {
        return this.investmentsService.createTransaction(req.accountId, req.user.id, dto);
    }
    async updateTransaction(req, id, dto) {
        return this.investmentsService.updateTransaction(req.accountId, id, dto);
    }
    async removeTransaction(req, id) {
        return this.investmentsService.removeTransaction(req.accountId, id);
    }
    async getPortfolioSummary(req) {
        return this.investmentsService.getPortfolioSummary(req.accountId);
    }
    async getPortfolioAnalytics(req, dto) {
        return this.investmentsService.getPortfolioAnalytics(req.accountId, dto);
    }
    async getAssetPriceHistory(req, id, days) {
        return this.investmentsService.getAssetPriceHistory(req.accountId, id, days ? parseInt(days) : 30);
    }
    async refreshPrices(req) {
        return this.investmentsService.refreshPrices(req.accountId);
    }
    async getInvestmentInsights(req, language) {
        return this.investmentInsightsService.getInvestmentInsights(req.accountId, language, req.user.id);
    }
};
exports.InvestmentsController = InvestmentsController;
__decorate([
    (0, common_1.Get)('assets/search'),
    __param(0, (0, common_1.Query)('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "searchAssets", null);
__decorate([
    (0, common_1.Get)('holdings'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "getHoldings", null);
__decorate([
    (0, common_1.Post)('holdings'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreatePortfolioHoldingDto]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "createHolding", null);
__decorate([
    (0, common_1.Delete)('holdings/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "removeHolding", null);
__decorate([
    (0, common_1.Get)('transactions'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('holdingId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "getTransactions", null);
__decorate([
    (0, common_1.Post)('transactions'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateInvestmentTransactionDto]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "createTransaction", null);
__decorate([
    (0, common_1.Patch)('transactions/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateInvestmentTransactionDto]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "updateTransaction", null);
__decorate([
    (0, common_1.Delete)('transactions/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "removeTransaction", null);
__decorate([
    (0, common_1.Get)('summary'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "getPortfolioSummary", null);
__decorate([
    (0, common_1.Post)('analytics'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.PortfolioAnalyticsRequestDto]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "getPortfolioAnalytics", null);
__decorate([
    (0, common_1.Get)('holdings/:id/price-history'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('days')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "getAssetPriceHistory", null);
__decorate([
    (0, common_1.Post)('refresh-prices'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "refreshPrices", null);
__decorate([
    (0, common_1.Get)('insights'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('language')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InvestmentsController.prototype, "getInvestmentInsights", null);
exports.InvestmentsController = InvestmentsController = __decorate([
    (0, common_1.Controller)('investments'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [investments_service_1.InvestmentsService,
        investment_insights_service_1.InvestmentInsightsService])
], InvestmentsController);
//# sourceMappingURL=investments.controller.js.map