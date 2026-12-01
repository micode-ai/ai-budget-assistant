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
var ExpensesController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpensesController = void 0;
const transaction_revisions_service_1 = require("../transaction-revisions/transaction-revisions.service");
const common_1 = require("@nestjs/common");
const expenses_service_1 = require("./expenses.service");
const expense_bulk_service_1 = require("./expense-bulk.service");
const expense_cross_account_service_1 = require("./expense-cross-account.service");
const budget_alert_service_1 = require("../budgets/budget-alert.service");
const shared_activity_service_1 = require("../notifications/shared-activity.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const trip_archived_guard_1 = require("../accounts/guards/trip-archived.guard");
const dto_1 = require("./dto");
let ExpensesController = ExpensesController_1 = class ExpensesController {
    constructor(expensesService, expenseBulkService, expenseCrossAccountService, budgetAlertService, sharedActivityService, revisionsService) {
        this.expensesService = expensesService;
        this.expenseBulkService = expenseBulkService;
        this.expenseCrossAccountService = expenseCrossAccountService;
        this.budgetAlertService = budgetAlertService;
        this.sharedActivityService = sharedActivityService;
        this.revisionsService = revisionsService;
        this.logger = new common_1.Logger(ExpensesController_1.name);
    }
    async create(req, dto) {
        const { expense, isNew } = await this.expensesService.create(req.accountId, req.user.id, dto);
        if (isNew) {
            this.budgetAlertService.checkBudgetsForAccount(req.accountId, dto.currencyCode)
                .catch(e => this.logger.error('Budget alert check failed', e));
            if (expense) {
                this.sharedActivityService.notifyExpenseCreated(req.accountId, req.user.id, expense.id, dto.amount, dto.currencyCode, dto.description).catch(e => this.logger.error('Shared activity notification failed', e));
            }
        }
        return expense;
    }
    async findAll(req, filters) {
        return this.expensesService.findAll(req.accountId, filters);
    }
    async revisions(req, id) {
        const expense = await this.expensesService.findOne(req.accountId, id);
        return this.revisionsService.list(req.accountId, 'expense', expense.id);
    }
    async findOne(req, id) {
        return this.expensesService.findOne(req.accountId, id);
    }
    async bulkUpdate(req, dto) {
        return this.expenseBulkService.bulkUpdate(req.accountId, dto);
    }
    async mergeExpenses(req, dto) {
        return this.expenseCrossAccountService.mergeExpenses(req.accountId, req.user.id, dto);
    }
    async update(req, id, dto) {
        const expense = await this.expensesService.update(req.accountId, id, dto, req.user.id);
        if (expense && (dto.amount !== undefined || dto.currencyCode !== undefined)) {
            this.budgetAlertService.checkBudgetsForAccount(req.accountId, expense.currencyCode)
                .catch(e => this.logger.error('Budget alert check failed', e));
        }
        return expense;
    }
    async remove(req, id) {
        return this.expensesService.remove(req.accountId, id);
    }
    async stopRecurring(req, id) {
        return this.expensesService.stopRecurring(req.accountId, id);
    }
    async move(req, id, dto) {
        return this.expenseCrossAccountService.moveToAccount(req.accountId, req.user.id, id, dto);
    }
    async getItems(req, id) {
        return this.expensesService.getItems(req.accountId, id);
    }
    async createItem(req, id, dto) {
        return this.expensesService.createItem(req.accountId, id, dto);
    }
    async updateItem(req, id, itemId, dto) {
        return this.expensesService.updateItem(req.accountId, id, itemId, dto);
    }
    async removeItem(req, id, itemId) {
        return this.expensesService.removeItem(req.accountId, id, itemId);
    }
    async getReceiptImage(req, id) {
        return this.expensesService.getReceiptImage(req.accountId, id);
    }
    async saveReceiptImage(req, id, dto) {
        return this.expensesService.saveReceiptImage(req.accountId, id, dto.imageBase64, dto.mimeType);
    }
    async deleteReceiptImage(req, id) {
        return this.expensesService.deleteReceiptImage(req.accountId, id);
    }
    async getReceiptParts(req, id, from) {
        return this.expensesService.getReceiptParts(req.accountId, id, from === '2' ? 2 : undefined);
    }
    async saveReceiptParts(req, id, dto) {
        return this.expensesService.saveReceiptParts(req.accountId, id, dto.parts);
    }
    async setSplits(req, id, body) {
        return this.expensesService.setSplits(req.accountId, id, body.splits);
    }
    async removeSplits(req, id) {
        return this.expensesService.removeSplits(req.accountId, id);
    }
};
exports.ExpensesController = ExpensesController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateExpenseDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.ExpenseFiltersDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id/revisions'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "revisions", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)('bulk'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.BulkUpdateExpensesDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "bulkUpdate", null);
__decorate([
    (0, common_1.Post)('merge'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.MergeExpensesDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "mergeExpenses", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateExpenseDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "remove", null);
__decorate([
    (0, common_1.Patch)(':id/stop-recurring'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "stopRecurring", null);
__decorate([
    (0, common_1.Post)(':id/move'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.MoveExpenseDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "move", null);
__decorate([
    (0, common_1.Get)(':id/items'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "getItems", null);
__decorate([
    (0, common_1.Post)(':id/items'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.CreateExpenseItemDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "createItem", null);
__decorate([
    (0, common_1.Patch)(':id/items/:itemId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('itemId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.UpdateExpenseItemDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "updateItem", null);
__decorate([
    (0, common_1.Delete)(':id/items/:itemId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('itemId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "removeItem", null);
__decorate([
    (0, common_1.Get)(':id/receipt-image'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "getReceiptImage", null);
__decorate([
    (0, common_1.Put)(':id/receipt-image'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SaveReceiptImageDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "saveReceiptImage", null);
__decorate([
    (0, common_1.Delete)(':id/receipt-image'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "deleteReceiptImage", null);
__decorate([
    (0, common_1.Get)(':id/receipt-parts'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('from')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "getReceiptParts", null);
__decorate([
    (0, common_1.Put)(':id/receipt-parts'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SaveReceiptPartsDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "saveReceiptParts", null);
__decorate([
    (0, common_1.Post)(':id/splits'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "setSplits", null);
__decorate([
    (0, common_1.Delete)(':id/splits'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "removeSplits", null);
exports.ExpensesController = ExpensesController = ExpensesController_1 = __decorate([
    (0, common_1.Controller)('expenses'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [expenses_service_1.ExpensesService,
        expense_bulk_service_1.ExpenseBulkService,
        expense_cross_account_service_1.ExpenseCrossAccountService,
        budget_alert_service_1.BudgetAlertService,
        shared_activity_service_1.SharedActivityService,
        transaction_revisions_service_1.TransactionRevisionsService])
], ExpensesController);
//# sourceMappingURL=expenses.controller.js.map