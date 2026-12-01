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
exports.ExchangeRateAlertsController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const exchange_rate_alerts_service_1 = require("./exchange-rate-alerts.service");
const dto_1 = require("./dto");
let ExchangeRateAlertsController = class ExchangeRateAlertsController {
    constructor(service) {
        this.service = service;
    }
    async create(req, dto) {
        return this.service.create(req.user.id, dto);
    }
    async findAll(req) {
        return this.service.findAllForUser(req.user.id);
    }
    async remove(req, id) {
        await this.service.remove(req.user.id, id);
        return { success: true };
    }
};
exports.ExchangeRateAlertsController = ExchangeRateAlertsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateExchangeRateWatchDto]),
    __metadata("design:returntype", Promise)
], ExchangeRateAlertsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ExchangeRateAlertsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExchangeRateAlertsController.prototype, "remove", null);
exports.ExchangeRateAlertsController = ExchangeRateAlertsController = __decorate([
    (0, common_1.Controller)('rate-watches'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [exchange_rate_alerts_service_1.ExchangeRateAlertsService])
], ExchangeRateAlertsController);
//# sourceMappingURL=exchange-rate-alerts.controller.js.map