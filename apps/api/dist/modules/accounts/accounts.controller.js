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
exports.AccountsController = void 0;
const common_1 = require("@nestjs/common");
const accounts_service_1 = require("./accounts.service");
const account_invitations_service_1 = require("./account-invitations.service");
const account_members_service_1 = require("./account-members.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_limit_guard_1 = require("../subscriptions/guards/account-limit.guard");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const dto_1 = require("./dto");
let AccountsController = class AccountsController {
    constructor(accountsService, invitationsService, membersService, subscriptionsService) {
        this.accountsService = accountsService;
        this.invitationsService = invitationsService;
        this.membersService = membersService;
        this.subscriptionsService = subscriptionsService;
    }
    async create(req, dto) {
        return this.accountsService.create(req.user.id, dto);
    }
    async findAll(req) {
        return this.accountsService.findAllForUser(req.user.id);
    }
    async findOne(req, id) {
        return this.accountsService.findOne(id, req.user.id);
    }
    async update(req, id, dto) {
        return this.accountsService.update(id, req.user.id, dto);
    }
    async setCategoryFixed(req, id, dto) {
        return this.accountsService.setCategoryFixed(id, req.user.id, dto.categoryId, dto.fixed);
    }
    async remove(req, id) {
        return this.accountsService.remove(id, req.user.id);
    }
    async createInvitation(req, id, dto) {
        await this.subscriptionsService.checkMemberLimit(req.user.id, id);
        return this.invitationsService.createInvitation(id, req.user.id, dto);
    }
    async getInvitations(req, id) {
        return this.invitationsService.getInvitations(id, req.user.id);
    }
    async getMyInvitations(req) {
        return this.invitationsService.getMyInvitations(req.user.id);
    }
    async respondToInvitation(req, id, dto) {
        return this.invitationsService.respondToInvitation(id, req.user.id, dto.action);
    }
    async cancelInvitation(req, id, invitationId) {
        return this.invitationsService.cancelInvitation(id, invitationId, req.user.id);
    }
    async acceptInvitation(req, dto) {
        return this.invitationsService.acceptInvitation(req.user.id, dto.inviteCode);
    }
    async declineInvitation(req, dto) {
        return this.invitationsService.declineInvitation(req.user.id, dto.inviteCode);
    }
    async getMembers(req, id) {
        return this.membersService.getMembers(id, req.user.id);
    }
    async updatePaymentInfo(req, id, dto) {
        return this.membersService.updatePaymentInfo(id, req.user.id, dto);
    }
    async updateMemberRole(req, id, memberId, dto) {
        return this.membersService.updateMemberRole(id, memberId, req.user.id, dto);
    }
    async removeMember(req, id, memberId) {
        return this.membersService.removeMember(id, memberId, req.user.id);
    }
    async leaveAccount(req, id) {
        return this.membersService.leaveAccount(id, req.user.id);
    }
    async archiveTrip(req, id, body) {
        return this.accountsService.archiveTrip(id, req.user.id, body.force);
    }
};
exports.AccountsController = AccountsController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(account_limit_guard_1.AccountLimitGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateAccountDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateAccountDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "update", null);
__decorate([
    (0, common_1.Put)(':id/fixed-categories'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SetCategoryFixedDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "setCategoryFixed", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':id/invitations'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.CreateInvitationDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "createInvitation", null);
__decorate([
    (0, common_1.Get)(':id/invitations'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "getInvitations", null);
__decorate([
    (0, common_1.Get)('invitations/mine'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "getMyInvitations", null);
__decorate([
    (0, common_1.Patch)('invitations/:id/respond'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.RespondToInvitationDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "respondToInvitation", null);
__decorate([
    (0, common_1.Delete)(':id/invitations/:invitationId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('invitationId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "cancelInvitation", null);
__decorate([
    (0, common_1.Post)('invitations/accept'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.AcceptInvitationDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "acceptInvitation", null);
__decorate([
    (0, common_1.Post)('invitations/decline'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.AcceptInvitationDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "declineInvitation", null);
__decorate([
    (0, common_1.Get)(':id/members'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "getMembers", null);
__decorate([
    (0, common_1.Patch)(':id/members/me/payment-info'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.AccountMemberPaymentInfoDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "updatePaymentInfo", null);
__decorate([
    (0, common_1.Patch)(':id/members/:memberId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('memberId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.UpdateMemberRoleDto]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "updateMemberRole", null);
__decorate([
    (0, common_1.Delete)(':id/members/:memberId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('memberId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "removeMember", null);
__decorate([
    (0, common_1.Post)(':id/leave'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "leaveAccount", null);
__decorate([
    (0, common_1.Patch)(':id/archive-trip'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], AccountsController.prototype, "archiveTrip", null);
exports.AccountsController = AccountsController = __decorate([
    (0, common_1.Controller)('accounts'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [accounts_service_1.AccountsService,
        account_invitations_service_1.AccountInvitationsService,
        account_members_service_1.AccountMembersService,
        usage_tracking_service_1.UsageTrackingService])
], AccountsController);
//# sourceMappingURL=accounts.controller.js.map