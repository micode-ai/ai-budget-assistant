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
exports.ReceiptSplitController = void 0;
const common_1 = require("@nestjs/common");
const receipt_split_service_1 = require("./receipt-split.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const trip_archived_guard_1 = require("../accounts/guards/trip-archived.guard");
const dto_1 = require("./dto");
let ReceiptSplitController = class ReceiptSplitController {
    constructor(receiptSplitService) {
        this.receiptSplitService = receiptSplitService;
    }
    async recentParticipants(req, limit) {
        return this.receiptSplitService.getRecentParticipantNames(req.accountId, limit);
    }
    async create(req, id, dto) {
        return this.receiptSplitService.createSplit(req.accountId, req.user.id, id, dto);
    }
    async get(req, id) {
        return this.receiptSplitService.getSplit(req.accountId, id);
    }
    async confirm(req, id, participantId) {
        return this.receiptSplitService.confirmParticipant(req.accountId, req.user.id, id, participantId);
    }
    async cancel(req, id) {
        return this.receiptSplitService.cancelSplit(req.accountId, id);
    }
    async resolveFlag(req, id, flagId) {
        return this.receiptSplitService.resolveFlag(req.accountId, id, flagId);
    }
    async reassignItem(req, id, itemId, dto) {
        return this.receiptSplitService.reassignItem(req.accountId, id, itemId, dto.participantIds);
    }
};
exports.ReceiptSplitController = ReceiptSplitController;
__decorate([
    (0, common_1.Get)('receipt-split/recent-participants'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "recentParticipants", null);
__decorate([
    (0, common_1.Post)(':id/receipt-split'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.CreateSplitDto]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id/receipt-split'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "get", null);
__decorate([
    (0, common_1.Patch)(':id/receipt-split/:participantId/confirm'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('participantId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "confirm", null);
__decorate([
    (0, common_1.Delete)(':id/receipt-split'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "cancel", null);
__decorate([
    (0, common_1.Patch)(':id/receipt-split/flags/:flagId/resolve'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('flagId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "resolveFlag", null);
__decorate([
    (0, common_1.Patch)(':id/receipt-split/items/:itemId/reassign'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('itemId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.ReassignSplitItemDto]),
    __metadata("design:returntype", Promise)
], ReceiptSplitController.prototype, "reassignItem", null);
exports.ReceiptSplitController = ReceiptSplitController = __decorate([
    (0, common_1.Controller)('expenses'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [receipt_split_service_1.ReceiptSplitService])
], ReceiptSplitController);
//# sourceMappingURL=receipt-split.controller.js.map