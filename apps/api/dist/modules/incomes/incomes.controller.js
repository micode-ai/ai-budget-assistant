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
exports.IncomesController = void 0;
const transaction_revisions_service_1 = require("../transaction-revisions/transaction-revisions.service");
const common_1 = require("@nestjs/common");
const incomes_service_1 = require("./incomes.service");
const income_bulk_service_1 = require("./income-bulk.service");
const income_refund_service_1 = require("./income-refund.service");
const link_refund_dto_1 = require("./dto/link-refund.dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const dto_1 = require("./dto");
let IncomesController = class IncomesController {
    constructor(incomesService, incomeBulkService, revisionsService, refundService) {
        this.incomesService = incomesService;
        this.incomeBulkService = incomeBulkService;
        this.revisionsService = revisionsService;
        this.refundService = refundService;
    }
    async create(req, dto) {
        return this.incomesService.create(req.accountId, req.user.id, dto);
    }
    async findAll(req, filters) {
        return this.incomesService.findAll(req.accountId, filters);
    }
    async bulkUpdate(req, dto) {
        return this.incomeBulkService.bulkUpdate(req.accountId, dto);
    }
    async refundCandidates(req, id) {
        return this.refundService.candidates(req.accountId, id);
    }
    async linkRefund(req, id, dto) {
        return this.refundService.link(req.accountId, id, dto.expenseId);
    }
    async unlinkRefund(req, id) {
        return this.refundService.unlink(req.accountId, id);
    }
    async revisions(req, id) {
        const income = await this.incomesService.findOne(req.accountId, id);
        return this.revisionsService.list(req.accountId, 'income', income.id);
    }
    async findOne(req, id) {
        return this.incomesService.findOne(req.accountId, id);
    }
    async update(req, id, dto) {
        return this.incomesService.update(req.accountId, id, dto, req.user.id);
    }
    async remove(req, id) {
        return this.incomesService.remove(req.accountId, id);
    }
};
exports.IncomesController = IncomesController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateIncomeDto]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.IncomeFiltersDto]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Patch)('bulk'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.BulkUpdateIncomesDto]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "bulkUpdate", null);
__decorate([
    (0, common_1.Get)(':id/refund-candidates'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "refundCandidates", null);
__decorate([
    (0, common_1.Put)(':id/refund-link'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, link_refund_dto_1.LinkRefundDto]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "linkRefund", null);
__decorate([
    (0, common_1.Delete)(':id/refund-link'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "unlinkRefund", null);
__decorate([
    (0, common_1.Get)(':id/revisions'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "revisions", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateIncomeDto]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], IncomesController.prototype, "remove", null);
exports.IncomesController = IncomesController = __decorate([
    (0, common_1.Controller)('incomes'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [incomes_service_1.IncomesService,
        income_bulk_service_1.IncomeBulkService,
        transaction_revisions_service_1.TransactionRevisionsService,
        income_refund_service_1.IncomeRefundService])
], IncomesController);
//# sourceMappingURL=incomes.controller.js.map