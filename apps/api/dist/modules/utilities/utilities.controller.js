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
exports.UtilitiesController = void 0;
const common_1 = require("@nestjs/common");
const utilities_service_1 = require("./utilities.service");
const dto_1 = require("./dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
let UtilitiesController = class UtilitiesController {
    constructor(utilities) {
        this.utilities = utilities;
    }
    summary(req, property) {
        return this.utilities.getSummary(req.accountId, req.user.currencyCode || 'USD', property || undefined);
    }
    async reading(req, expenseId) {
        return (await this.utilities.findForExpense(req.accountId, expenseId)) ?? null;
    }
    upsert(req, expenseId, dto) {
        return this.utilities.upsert(req.accountId, expenseId, dto);
    }
    remove(req, expenseId) {
        return this.utilities.remove(req.accountId, expenseId);
    }
};
exports.UtilitiesController = UtilitiesController;
__decorate([
    (0, common_1.Get)('summary'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('property')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], UtilitiesController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('readings/:expenseId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], UtilitiesController.prototype, "reading", null);
__decorate([
    (0, common_1.Put)('readings/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpsertUtilityReadingDto]),
    __metadata("design:returntype", void 0)
], UtilitiesController.prototype, "upsert", null);
__decorate([
    (0, common_1.Delete)('readings/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], UtilitiesController.prototype, "remove", null);
exports.UtilitiesController = UtilitiesController = __decorate([
    (0, common_1.Controller)('utilities'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [utilities_service_1.UtilitiesService])
], UtilitiesController);
//# sourceMappingURL=utilities.controller.js.map