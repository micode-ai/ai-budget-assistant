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
exports.WalletController = void 0;
const common_1 = require("@nestjs/common");
const wallet_service_1 = require("./wallet.service");
const historical_rate_service_1 = require("../currency-exchange/historical-rate.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const trip_archived_guard_1 = require("../accounts/guards/trip-archived.guard");
const dto_1 = require("./dto");
let WalletController = class WalletController {
    constructor(walletService, historicalRates) {
        this.walletService = walletService;
        this.historicalRates = historicalRates;
    }
    async setBalance(req, dto) {
        return this.walletService.setBalance(req.accountId, req.user.id, dto);
    }
    async createAdjustment(req, dto) {
        return this.walletService.createAdjustment(req.accountId, req.user.id, dto);
    }
    async listAdjustments(req) {
        return this.walletService.listAdjustments(req.accountId);
    }
    async findAll(req) {
        return this.walletService.findAll(req.accountId);
    }
    async getSummary(req) {
        return this.walletService.getSummary(req.accountId, req.user.id);
    }
    async getAllSummaries(req) {
        return this.walletService.getSummariesForAccounts(req.user.id);
    }
    async getBalanceHistory(req, days) {
        const parsedDays = days ? parseInt(days, 10) : 30;
        const safeDays = Number.isNaN(parsedDays) ? 30 : parsedDays;
        return this.walletService.getBalanceHistory(req.accountId, safeDays);
    }
    async getMonthlyBalanceHistory(req, months) {
        const parsedMonths = months ? parseInt(months, 10) : 6;
        const safeMonths = Number.isNaN(parsedMonths) ? 6 : parsedMonths;
        const history = await this.walletService.getMonthlyBalanceHistory(req.accountId, safeMonths, req.user.timezone);
        const pastMonths = history.months.slice(0, -1).map((m) => m.month);
        const monthEndRates = this.historicalRates && pastMonths.length > 0 ? await this.historicalRates.getMonthEndRates(pastMonths) : {};
        return { ...history, monthEndRates };
    }
    async remove(req, currencyCode) {
        return this.walletService.remove(req.accountId, currencyCode);
    }
};
exports.WalletController = WalletController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SetWalletBalanceDto]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "setBalance", null);
__decorate([
    (0, common_1.Post)('adjustments'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateWalletAdjustmentDto]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "createAdjustment", null);
__decorate([
    (0, common_1.Get)('adjustments'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "listAdjustments", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('summary'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "getSummary", null);
__decorate([
    (0, common_1.Get)('summaries'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "getAllSummaries", null);
__decorate([
    (0, common_1.Get)('balance-history'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('days')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "getBalanceHistory", null);
__decorate([
    (0, common_1.Get)('balance-history/monthly'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('months')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "getMonthlyBalanceHistory", null);
__decorate([
    (0, common_1.Delete)(':currencyCode'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('currencyCode')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "remove", null);
exports.WalletController = WalletController = __decorate([
    (0, common_1.Controller)('wallet'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [wallet_service_1.WalletService,
        historical_rate_service_1.HistoricalRateService])
], WalletController);
//# sourceMappingURL=wallet.controller.js.map