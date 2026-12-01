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
exports.GroupsController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const groups_service_1 = require("./groups.service");
const group_ownership_service_1 = require("./group-ownership.service");
const group_items_service_1 = require("./group-items.service");
const group_merge_service_1 = require("./group-merge.service");
const guards_1 = require("./guards");
const dto_1 = require("./dto");
let GroupsController = class GroupsController {
    constructor(service, ownership, items, merger) {
        this.service = service;
        this.ownership = ownership;
        this.items = items;
        this.merger = merger;
    }
    list(req) {
        return this.service.listGroups(req.user.id);
    }
    create(req, dto) {
        return this.service.createGroup(req.user.id, req.user.name, dto);
    }
    preview(req, guestToken) {
        return this.service.preview(req.user.id, guestToken);
    }
    join(req, dto) {
        return this.service.join(req.user.id, dto);
    }
    linkGuest(req, dto) {
        return this.service.linkGuest(req.user.id, dto.code, { merge: dto.merge === true });
    }
    detail(req) {
        return this.service.getDetail(req.groupId, req.groupMember.id);
    }
    activity(req, q) {
        return this.service.getActivity(req.groupId, q.before, q.limit);
    }
    fxPreview(req, q) {
        return this.service.fxPreview(req.groupId, q.currency);
    }
    update(req, dto) {
        return this.service.updateGroup(req.groupId, req.groupMember.id, dto);
    }
    rotateLink(req) {
        return this.service.rotateLink(req.groupId);
    }
    async transferOwner(req, dto) {
        await this.ownership.transfer(req.groupId, { memberId: req.groupMember.id, userId: req.user.id }, dto.memberId);
        return this.service.getDetail(req.groupId, req.groupMember.id);
    }
    async adopt(req) {
        await this.ownership.adopt(req.groupId, req.groupMember.id, req.user.id);
        return this.service.getDetail(req.groupId, req.groupMember.id);
    }
    archive(req, dto) {
        return this.service.archive(req.groupId, req.groupMember.id, dto.force === true);
    }
    async remove(req) {
        await this.service.deleteGroup(req.groupId);
    }
    addMember(req, dto) {
        return this.service.addMember(req.groupId, req.groupMember.id, dto);
    }
    updateMember(req, memberId, dto) {
        return this.service.updateMember(req.groupId, req.groupMember.id, memberId, dto);
    }
    async removeMember(req, memberId) {
        await this.service.removeMember(req.groupId, req.groupMember.id, memberId);
    }
    resetClaim(req, memberId) {
        return this.service.resetClaim(req.groupId, req.groupMember.id, memberId);
    }
    async mergeMember(req, memberId, dto) {
        await this.merger.merge(req.groupId, req.groupMember.id, memberId, dto.intoMemberId);
        return this.service.getDetail(req.groupId, req.groupMember.id);
    }
    createExpense(req, dto) {
        return this.service.createExpense(req.groupId, req.groupMember.id, dto);
    }
    updateExpense(req, expenseId, dto) {
        return this.service.updateExpense(req.groupId, req.groupMember.id, expenseId, dto);
    }
    deleteExpense(req, expenseId) {
        return this.service.deleteExpense(req.groupId, req.groupMember.id, expenseId);
    }
    expenseItems(req, expenseId) {
        return this.items.getItems(req.groupId, req.groupMember.id, expenseId);
    }
    setMyClaims(req, expenseId, dto) {
        return this.items.setMyClaims(req.groupId, req.groupMember.id, expenseId, dto.itemIds, { strict: true });
    }
    setClaims(req, expenseId, dto) {
        return this.items.setClaims(req.groupId, req.groupMember.id, expenseId, dto.claims);
    }
    closeClaims(req, expenseId, dto) {
        return this.items.closeClaims(req.groupId, req.groupMember.id, expenseId, dto.reopen === true);
    }
    createSettlement(req, dto) {
        return this.service.createSettlement(req.groupId, req.groupMember.id, dto);
    }
    voidSettlement(req, settlementId) {
        return this.service.voidSettlement(req.groupId, req.groupMember.id, settlementId);
    }
};
exports.GroupsController = GroupsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateGroupDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('preview'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('guestToken')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "preview", null);
__decorate([
    (0, common_1.Post)('join'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.JoinGroupDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "join", null);
__decorate([
    (0, common_1.Post)('link-guest'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.LinkGuestDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "linkGuest", null);
__decorate([
    (0, common_1.Get)(':groupId'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "detail", null);
__decorate([
    (0, common_1.Get)(':groupId/activity'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.GroupActivityQueryDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "activity", null);
__decorate([
    (0, common_1.Get)(':groupId/fx-preview'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.GroupFxPreviewQueryDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "fxPreview", null);
__decorate([
    (0, common_1.Patch)(':groupId'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.UpdateGroupDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':groupId/rotate-link'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "rotateLink", null);
__decorate([
    (0, common_1.Post)(':groupId/owner'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.TransferGroupOwnerDto]),
    __metadata("design:returntype", Promise)
], GroupsController.prototype, "transferOwner", null);
__decorate([
    (0, common_1.Post)(':groupId/adopt'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], GroupsController.prototype, "adopt", null);
__decorate([
    (0, common_1.Post)(':groupId/archive'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.ArchiveGroupDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "archive", null);
__decorate([
    (0, common_1.Delete)(':groupId'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], GroupsController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':groupId/members'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.AddGroupMemberDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "addMember", null);
__decorate([
    (0, common_1.Patch)(':groupId/members/:memberId'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('memberId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateGroupMemberDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "updateMember", null);
__decorate([
    (0, common_1.Delete)(':groupId/members/:memberId'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('memberId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], GroupsController.prototype, "removeMember", null);
__decorate([
    (0, common_1.Post)(':groupId/members/:memberId/reset-claim'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('memberId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "resetClaim", null);
__decorate([
    (0, common_1.Post)(':groupId/members/:memberId/merge'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('memberId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.MergeGroupMemberDto]),
    __metadata("design:returntype", Promise)
], GroupsController.prototype, "mergeMember", null);
__decorate([
    (0, common_1.Post)(':groupId/expenses'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateGroupExpenseDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "createExpense", null);
__decorate([
    (0, common_1.Patch)(':groupId/expenses/:expenseId'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateGroupExpenseDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "updateExpense", null);
__decorate([
    (0, common_1.Delete)(':groupId/expenses/:expenseId'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "deleteExpense", null);
__decorate([
    (0, common_1.Get)(':groupId/expenses/:expenseId/items'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "expenseItems", null);
__decorate([
    (0, common_1.Put)(':groupId/expenses/:expenseId/claims/me'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SetMyGroupClaimsDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "setMyClaims", null);
__decorate([
    (0, common_1.Put)(':groupId/expenses/:expenseId/claims'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SetGroupClaimsDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "setClaims", null);
__decorate([
    (0, common_1.Post)(':groupId/expenses/:expenseId/claims/close'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.CloseGroupClaimsDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "closeClaims", null);
__decorate([
    (0, common_1.Post)(':groupId/settlements'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateGroupSettlementDto]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "createSettlement", null);
__decorate([
    (0, common_1.Delete)(':groupId/settlements/:settlementId'),
    (0, common_1.UseGuards)(guards_1.GroupMemberGuard, guards_1.GroupActiveGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('settlementId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupsController.prototype, "voidSettlement", null);
exports.GroupsController = GroupsController = __decorate([
    (0, common_1.Controller)('groups'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [groups_service_1.GroupsService,
        group_ownership_service_1.GroupOwnershipService,
        group_items_service_1.GroupItemsService,
        group_merge_service_1.GroupMergeService])
], GroupsController);
//# sourceMappingURL=groups.controller.js.map