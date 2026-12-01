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
var PublicExpenseWriteAdapter_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicExpenseWriteAdapter = exports.parseIdempotencyKey = exports.assertReferencesBelongToAccount = void 0;
exports.toInternalCreateDto = toInternalCreateDto;
exports.toInternalUpdateDto = toInternalUpdateDto;
exports.assertNotMirrorOwned = assertNotMirrorOwned;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const budget_alert_service_1 = require("../budgets/budget-alert.service");
const expenses_service_1 = require("../expenses/expenses.service");
const shared_activity_service_1 = require("../notifications/shared-activity.service");
const public_api_error_1 = require("./public-api-error");
const public_expenses_query_1 = require("./public-expenses.query");
const public_idempotency_util_1 = require("./public-idempotency.util");
const public_write_shared_1 = require("./public-write.shared");
Object.defineProperty(exports, "assertReferencesBelongToAccount", { enumerable: true, get: function () { return public_write_shared_1.assertReferencesBelongToAccount; } });
Object.defineProperty(exports, "parseIdempotencyKey", { enumerable: true, get: function () { return public_write_shared_1.parseIdempotencyKey; } });
function toInternalCreateDto(body, opts) {
    return {
        localId: opts.idempotencyKey,
        amount: Number(body.amount),
        currencyCode: body.currency ?? opts.baseCurrency,
        date: body.date,
        time: body.time,
        categoryId: body.category_id,
        description: body.description,
        merchant: body.merchant,
        notes: body.notes,
        location: body.location
            ? { lat: body.location.lat, lng: body.location.lng, name: body.location.name ?? undefined }
            : undefined,
        tagIds: body.tag_ids,
        projectId: body.project_id,
        items: body.items?.map((item, index) => ({
            description: item.description,
            quantity: item.quantity !== undefined ? Number(item.quantity) : 1,
            unitPrice: item.unit_price !== undefined ? Number(item.unit_price) : 0,
            totalPrice: Number(item.total_price),
            sortOrder: index,
        })),
        source: 'api',
    };
}
function toInternalUpdateDto(body) {
    const dto = {};
    const clearable = (v) => v;
    if (body.amount !== undefined)
        dto.amount = Number(body.amount);
    if (body.currency !== undefined)
        dto.currencyCode = body.currency;
    if (body.date !== undefined)
        dto.date = body.date;
    if (body.time !== undefined)
        dto.time = clearable(body.time);
    if (body.category_id !== undefined)
        dto.categoryId = clearable(body.category_id);
    if (body.description !== undefined)
        dto.description = clearable(body.description);
    if (body.merchant !== undefined)
        dto.merchant = body.merchant;
    if (body.notes !== undefined)
        dto.notes = clearable(body.notes);
    if (body.location !== undefined) {
        dto.location = body.location
            ? { lat: body.location.lat, lng: body.location.lng, name: body.location.name ?? undefined }
            : null;
    }
    if (body.tag_ids !== undefined)
        dto.tagIds = body.tag_ids;
    if (body.project_id !== undefined)
        dto.projectId = body.project_id;
    return dto;
}
const MIRROR_OWNED_FIELDS = ['amount', 'currency', 'date'];
function assertNotMirrorOwned(source, body) {
    if (source !== 'group')
        return;
    const fields = {};
    for (const f of MIRROR_OWNED_FIELDS) {
        if (body[f] !== undefined)
            fields[f] = ['set by the shared group'];
    }
    if (Object.keys(fields).length > 0) {
        throw new public_api_error_1.PublicApiError(422, 'validation_failed', 'This expense is a share of a shared group expense; its amount, currency and date follow the group.', {
            fields,
        });
    }
}
let PublicExpenseWriteAdapter = PublicExpenseWriteAdapter_1 = class PublicExpenseWriteAdapter {
    constructor(prisma, expenses, budgetAlerts, sharedActivity) {
        this.prisma = prisma;
        this.expenses = expenses;
        this.budgetAlerts = budgetAlerts;
        this.sharedActivity = sharedActivity;
        this.logger = new common_1.Logger(PublicExpenseWriteAdapter_1.name);
    }
    async create(ctx, rawKey, body) {
        const key = (0, public_write_shared_1.parseIdempotencyKey)(rawKey);
        const existingId = await (0, public_idempotency_util_1.findOwnByIdempotencyKey)(this.prisma.expense, ctx, key, { noun: 'expense', hasPlanned: true });
        if (existingId)
            return { id: existingId, isNew: false };
        await (0, public_write_shared_1.assertReferencesBelongToAccount)(this.prisma, ctx.accountId, body);
        const baseCurrency = body.currency ?? (await (0, public_write_shared_1.fetchAccountCurrency)(this.prisma, ctx.accountId));
        const dto = toInternalCreateDto(body, { idempotencyKey: key, baseCurrency });
        const { expense, isNew } = await this.expenses.create(ctx.accountId, ctx.userId, dto, {
            createdByOAuthClientId: ctx.clientDbId,
        });
        if (!expense)
            throw new Error('ExpensesService.create returned no expense');
        if (isNew) {
            this.budgetAlerts
                .checkBudgetsForAccount(ctx.accountId, dto.currencyCode)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PublicExpenseWriteAdapter.checkBudgetsForAccount'));
            this.sharedActivity
                .notifyExpenseCreated(ctx.accountId, ctx.userId, expense.id, dto.amount, dto.currencyCode, dto.description)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PublicExpenseWriteAdapter.notifyExpenseCreated'));
        }
        return { id: expense.id, isNew };
    }
    async update(ctx, id, body) {
        const row = await (0, public_expenses_query_1.getPublicExpense)(this.prisma, ctx.accountId, id);
        assertNotMirrorOwned(row.source, body);
        await (0, public_write_shared_1.assertReferencesBelongToAccount)(this.prisma, ctx.accountId, body);
        const dto = toInternalUpdateDto(body);
        const updated = await this.expenses.update(ctx.accountId, row.id, dto);
        if (updated && (dto.amount !== undefined || dto.currencyCode !== undefined)) {
            this.budgetAlerts
                .checkBudgetsForAccount(ctx.accountId, updated.currencyCode)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PublicExpenseWriteAdapter.checkBudgetsForAccount'));
        }
        return { id: row.id };
    }
    async remove(ctx, id) {
        const row = await (0, public_expenses_query_1.getPublicExpense)(this.prisma, ctx.accountId, id);
        await this.expenses.remove(ctx.accountId, row.id);
    }
};
exports.PublicExpenseWriteAdapter = PublicExpenseWriteAdapter;
exports.PublicExpenseWriteAdapter = PublicExpenseWriteAdapter = PublicExpenseWriteAdapter_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        expenses_service_1.ExpensesService,
        budget_alert_service_1.BudgetAlertService,
        shared_activity_service_1.SharedActivityService])
], PublicExpenseWriteAdapter);
//# sourceMappingURL=public-expense-write.adapter.js.map