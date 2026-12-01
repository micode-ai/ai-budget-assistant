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
exports.MerchantRulesController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const merchant_rules_service_1 = require("./merchant-rules.service");
const dto_1 = require("./dto");
let MerchantRulesController = class MerchantRulesController {
    constructor(merchantRules) {
        this.merchantRules = merchantRules;
    }
    listRules(req) {
        return this.merchantRules.listRules(req.accountId);
    }
    deleteRule(req, id) {
        return this.merchantRules.deleteRule(req.accountId, id);
    }
    previewReapply(req, id) {
        return this.merchantRules.previewReapply(req.accountId, id);
    }
    reapply(req, id, dto) {
        return this.merchantRules.reapply(req.accountId, id, dto.categoryIds);
    }
};
exports.MerchantRulesController = MerchantRulesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], MerchantRulesController.prototype, "listRules", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], MerchantRulesController.prototype, "deleteRule", null);
__decorate([
    (0, common_1.Get)(':id/reapply-preview'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], MerchantRulesController.prototype, "previewReapply", null);
__decorate([
    (0, common_1.Post)(':id/reapply'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.ReapplyMerchantRuleDto]),
    __metadata("design:returntype", void 0)
], MerchantRulesController.prototype, "reapply", null);
exports.MerchantRulesController = MerchantRulesController = __decorate([
    (0, common_1.Controller)('merchant-rules'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [merchant_rules_service_1.MerchantRulesService])
], MerchantRulesController);
//# sourceMappingURL=merchant-rules.controller.js.map