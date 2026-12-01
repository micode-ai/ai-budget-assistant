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
exports.AnomalyController = void 0;
const common_1 = require("@nestjs/common");
const anomaly_service_1 = require("./anomaly.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
let AnomalyController = class AnomalyController {
    constructor(service) {
        this.service = service;
    }
    findAll(req, unread) {
        return this.service.findAll(req.accountId, unread === 'true');
    }
    async getPriceCheckSummary(req) {
        const since = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
        return this.service.getPriceCheckSummary(req.accountId, since);
    }
    listSuppressions(req) {
        return this.service.listSuppressions(req.accountId);
    }
    removeSuppression(req, id) {
        return this.service.removeSuppression(req.accountId, id);
    }
    markNormal(req, id) {
        return this.service.markNormal(req.accountId, req.user.id, id);
    }
    markAllRead(req) {
        return this.service.markAllRead(req.accountId);
    }
    markRead(req, id) {
        return this.service.markRead(req.accountId, id);
    }
    dismiss(req, id) {
        return this.service.dismiss(req.accountId, id);
    }
};
exports.AnomalyController = AnomalyController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('unread')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('price-check-summary'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AnomalyController.prototype, "getPriceCheckSummary", null);
__decorate([
    (0, common_1.Get)('suppressions'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "listSuppressions", null);
__decorate([
    (0, common_1.Delete)('suppressions/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "removeSuppression", null);
__decorate([
    (0, common_1.Post)(':id/normal'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "markNormal", null);
__decorate([
    (0, common_1.Patch)('read-all'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "markAllRead", null);
__decorate([
    (0, common_1.Patch)(':id/read'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "markRead", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AnomalyController.prototype, "dismiss", null);
exports.AnomalyController = AnomalyController = __decorate([
    (0, common_1.Controller)('alerts'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [anomaly_service_1.AnomalyService])
], AnomalyController);
//# sourceMappingURL=anomaly.controller.js.map