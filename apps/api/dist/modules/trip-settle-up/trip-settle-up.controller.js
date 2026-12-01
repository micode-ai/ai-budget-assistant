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
exports.TripSettleUpController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const trip_archived_guard_1 = require("../accounts/guards/trip-archived.guard");
const trip_settle_up_service_1 = require("./trip-settle-up.service");
const dto_1 = require("./dto");
let TripSettleUpController = class TripSettleUpController {
    constructor(tripSettleUpService) {
        this.tripSettleUpService = tripSettleUpService;
    }
    async getBalances(req) {
        return this.tripSettleUpService.getBalances(req.accountId);
    }
    async createPayment(req, dto) {
        return this.tripSettleUpService.createPayment(req.accountId, dto, req.user.id);
    }
    async confirmPayment(req, txnId) {
        return this.tripSettleUpService.confirmPayment(req.accountId, txnId, req.user.id);
    }
};
exports.TripSettleUpController = TripSettleUpController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], TripSettleUpController.prototype, "getBalances", null);
__decorate([
    (0, common_1.Post)('pay'),
    (0, common_1.UseGuards)(trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SettleUpPayDto]),
    __metadata("design:returntype", Promise)
], TripSettleUpController.prototype, "createPayment", null);
__decorate([
    (0, common_1.Patch)(':txnId/confirm'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('txnId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], TripSettleUpController.prototype, "confirmPayment", null);
exports.TripSettleUpController = TripSettleUpController = __decorate([
    (0, common_1.Controller)('accounts/:id/settle-up'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [trip_settle_up_service_1.TripSettleUpService])
], TripSettleUpController);
//# sourceMappingURL=trip-settle-up.controller.js.map