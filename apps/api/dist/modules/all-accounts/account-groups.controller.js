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
exports.AccountGroupsController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const subscription_tier_guard_1 = require("../subscriptions/guards/subscription-tier.guard");
const require_tier_decorator_1 = require("../subscriptions/decorators/require-tier.decorator");
const account_groups_service_1 = require("./account-groups.service");
const all_accounts_service_1 = require("./all-accounts.service");
const all_accounts_controller_1 = require("./all-accounts.controller");
const account_groups_dto_1 = require("./dto/account-groups.dto");
let AccountGroupsController = class AccountGroupsController {
    constructor(groups, allAccounts) {
        this.groups = groups;
        this.allAccounts = allAccounts;
    }
    list(req) {
        return this.groups.list(req.user.id);
    }
    create(req, dto) {
        return this.groups.create(req.user.id, dto);
    }
    async analytics(req, id, start, end) {
        const period = (0, all_accounts_controller_1.parsePeriod)(start, end);
        const onlyAccountIds = await this.groups.resolveAccountIds(req.user.id, id);
        return this.allAccounts.getAnalytics({ id: req.user.id, currencyCode: req.user.currencyCode || 'USD' }, { ...period, exclude: [], onlyAccountIds, groupId: id });
    }
    update(req, id, dto) {
        return this.groups.update(req.user.id, id, dto);
    }
    remove(req, id) {
        return this.groups.remove(req.user.id, id);
    }
};
exports.AccountGroupsController = AccountGroupsController;
__decorate([
    (0, common_1.Get)(),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AccountGroupsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, account_groups_dto_1.UpsertAccountGroupBody]),
    __metadata("design:returntype", void 0)
], AccountGroupsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id/analytics'),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('start')),
    __param(3, (0, common_1.Query)('end')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", Promise)
], AccountGroupsController.prototype, "analytics", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, account_groups_dto_1.UpsertAccountGroupBody]),
    __metadata("design:returntype", void 0)
], AccountGroupsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AccountGroupsController.prototype, "remove", null);
exports.AccountGroupsController = AccountGroupsController = __decorate([
    (0, common_1.Controller)('account-groups'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [account_groups_service_1.AccountGroupsService,
        all_accounts_service_1.AllAccountsService])
], AccountGroupsController);
//# sourceMappingURL=account-groups.controller.js.map