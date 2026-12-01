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
exports.GroupBudgetMirrorController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const group_budget_mirror_service_1 = require("./group-budget-mirror.service");
const guards_1 = require("./guards");
const dto_1 = require("./dto");
let GroupBudgetMirrorController = class GroupBudgetMirrorController {
    constructor(mirror) {
        this.mirror = mirror;
    }
    get(req) {
        return this.mirror.getMirror(req.groupId, req.groupMember.id, req.user.id);
    }
    enable(req, dto) {
        return this.mirror.enable(req.groupId, req.groupMember.id, req.user.id, dto);
    }
    async disable(req) {
        await this.mirror.disable(req.groupId, req.groupMember.id, req.user.id);
    }
    links(req) {
        return this.mirror.getLinks(req.groupId, req.groupMember.id, req.user.id);
    }
    link(req, dto) {
        return this.mirror.createLink(req.groupId, req.groupMember.id, req.user.id, dto);
    }
    accept(req, suggestionId) {
        return this.mirror.acceptSuggestion(req.groupId, req.groupMember.id, req.user.id, suggestionId);
    }
    reject(req, suggestionId) {
        return this.mirror.rejectSuggestion(req.groupId, req.groupMember.id, req.user.id, suggestionId);
    }
    unlink(req, linkId) {
        return this.mirror.unlink(req.groupId, req.groupMember.id, req.user.id, linkId);
    }
};
exports.GroupBudgetMirrorController = GroupBudgetMirrorController;
__decorate([
    (0, common_1.Get)(':groupId/budget-mirror'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 60, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "get", null);
__decorate([
    (0, common_1.Put)(':groupId/budget-mirror'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SetGroupBudgetMirrorDto]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "enable", null);
__decorate([
    (0, common_1.Delete)(':groupId/budget-mirror'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], GroupBudgetMirrorController.prototype, "disable", null);
__decorate([
    (0, common_1.Get)(':groupId/budget-links'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 60, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "links", null);
__decorate([
    (0, common_1.Post)(':groupId/budget-links'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateGroupCashLinkDto]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "link", null);
__decorate([
    (0, common_1.Post)(':groupId/budget-links/suggestions/:suggestionId/accept'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('suggestionId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)(':groupId/budget-links/suggestions/:suggestionId/reject'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('suggestionId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "reject", null);
__decorate([
    (0, common_1.Delete)(':groupId/budget-links/:linkId'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('linkId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], GroupBudgetMirrorController.prototype, "unlink", null);
exports.GroupBudgetMirrorController = GroupBudgetMirrorController = __decorate([
    (0, common_1.Controller)('groups'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [group_budget_mirror_service_1.GroupBudgetMirrorService])
], GroupBudgetMirrorController);
//# sourceMappingURL=group-budget-mirror.controller.js.map