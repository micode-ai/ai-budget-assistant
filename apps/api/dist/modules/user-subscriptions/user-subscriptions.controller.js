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
exports.UserSubscriptionsController = void 0;
const common_1 = require("@nestjs/common");
const user_subscriptions_service_1 = require("./user-subscriptions.service");
const dto_1 = require("./dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
let UserSubscriptionsController = class UserSubscriptionsController {
    constructor(service) {
        this.service = service;
    }
    findAll(req) {
        return this.service.findAll(req.accountId);
    }
    create(req, dto) {
        return this.service.create(req.accountId, dto);
    }
    update(req, id, dto) {
        return this.service.update(req.accountId, id, dto);
    }
    remove(req, id) {
        return this.service.remove(req.accountId, id);
    }
};
exports.UserSubscriptionsController = UserSubscriptionsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], UserSubscriptionsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateUserSubscriptionDto]),
    __metadata("design:returntype", void 0)
], UserSubscriptionsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateUserSubscriptionDto]),
    __metadata("design:returntype", void 0)
], UserSubscriptionsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], UserSubscriptionsController.prototype, "remove", null);
exports.UserSubscriptionsController = UserSubscriptionsController = __decorate([
    (0, common_1.Controller)('user-subscriptions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [user_subscriptions_service_1.UserSubscriptionsService])
], UserSubscriptionsController);
//# sourceMappingURL=user-subscriptions.controller.js.map