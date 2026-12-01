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
exports.CurrencyExchangeController = void 0;
const common_1 = require("@nestjs/common");
const currency_exchange_service_1 = require("./currency-exchange.service");
const exchange_rate_service_1 = require("./exchange-rate.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const dto_1 = require("./dto");
let CurrencyExchangeController = class CurrencyExchangeController {
    constructor(exchangeService, rateService) {
        this.exchangeService = exchangeService;
        this.rateService = rateService;
    }
    async create(req, dto) {
        return this.exchangeService.create(req.accountId, req.user.id, dto);
    }
    async findAll(req, filters) {
        return this.exchangeService.findAll(req.accountId, filters);
    }
    async getRates(base) {
        return this.rateService.getRates(base || 'USD');
    }
    async findOne(req, id) {
        return this.exchangeService.findOne(req.accountId, id);
    }
    async update(req, id, dto) {
        return this.exchangeService.update(req.accountId, id, dto);
    }
    async remove(req, id) {
        return this.exchangeService.remove(req.accountId, id);
    }
};
exports.CurrencyExchangeController = CurrencyExchangeController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateCurrencyExchangeDto]),
    __metadata("design:returntype", Promise)
], CurrencyExchangeController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CurrencyExchangeFiltersDto]),
    __metadata("design:returntype", Promise)
], CurrencyExchangeController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('rates'),
    __param(0, (0, common_1.Query)('base')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CurrencyExchangeController.prototype, "getRates", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], CurrencyExchangeController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateCurrencyExchangeDto]),
    __metadata("design:returntype", Promise)
], CurrencyExchangeController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], CurrencyExchangeController.prototype, "remove", null);
exports.CurrencyExchangeController = CurrencyExchangeController = __decorate([
    (0, common_1.Controller)('currency-exchanges'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [currency_exchange_service_1.CurrencyExchangeService,
        exchange_rate_service_1.ExchangeRateService])
], CurrencyExchangeController);
//# sourceMappingURL=currency-exchange.controller.js.map