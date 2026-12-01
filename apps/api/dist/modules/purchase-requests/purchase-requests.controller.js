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
exports.PurchaseRequestsController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const purchase_requests_service_1 = require("./purchase-requests.service");
const dto_1 = require("./dto");
let PurchaseRequestsController = class PurchaseRequestsController {
    constructor(svc) {
        this.svc = svc;
    }
    async updateApprovalRule(req, dto) {
        if (req.accountRole !== 'owner') {
            throw new common_1.ForbiddenException('Only the account owner can change the approval rule');
        }
        return this.svc.updateApprovalRule(req.accountId, dto.rule);
    }
    getPendingCount(req) {
        return this.svc.getPendingCount(req.accountId);
    }
    findAll(req, status) {
        return this.svc.findAll(req.accountId, status);
    }
    create(req, dto) {
        return this.svc.create(req.accountId, req.user.id, dto);
    }
    findOne(req, id) {
        return this.svc.findOne(id, req.accountId);
    }
    vote(req, id, dto) {
        return this.svc.vote(id, req.accountId, req.user.id, dto);
    }
    convert(req, id) {
        return this.svc.convert(id, req.accountId, req.user.id);
    }
    markPurchased(req, id) {
        return this.svc.markPurchased(id, req.accountId, req.user.id);
    }
    updateRequest(req, id, dto) {
        return this.svc.update(id, req.accountId, req.user.id, req.accountRole, dto);
    }
    cancel(req, id) {
        return this.svc.cancel(id, req.accountId, req.user.id, req.accountRole);
    }
};
exports.PurchaseRequestsController = PurchaseRequestsController;
__decorate([
    (0, common_1.Patch)('settings/approval-rule'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.UpdateApprovalRuleApiDto]),
    __metadata("design:returntype", Promise)
], PurchaseRequestsController.prototype, "updateApprovalRule", null);
__decorate([
    (0, common_1.Get)('pending-count'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "getPendingCount", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreatePurchaseRequestApiDto]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(':id/vote'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.VotePurchaseRequestApiDto]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "vote", null);
__decorate([
    (0, common_1.Post)(':id/convert'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "convert", null);
__decorate([
    (0, common_1.Post)(':id/mark-purchased'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "markPurchased", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdatePurchaseRequestApiDto]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "updateRequest", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PurchaseRequestsController.prototype, "cancel", null);
exports.PurchaseRequestsController = PurchaseRequestsController = __decorate([
    (0, common_1.Controller)('purchase-requests'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [purchase_requests_service_1.PurchaseRequestsService])
], PurchaseRequestsController);
//# sourceMappingURL=purchase-requests.controller.js.map