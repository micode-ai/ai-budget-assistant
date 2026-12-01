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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicBudgetWriteAdapter = void 0;
exports.toInternalBudgetCreateDto = toInternalBudgetCreateDto;
exports.toInternalBudgetUpdateDto = toInternalBudgetUpdateDto;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const budgets_service_1 = require("../budgets/budgets.service");
const public_api_error_1 = require("./public-api-error");
const public_categories_query_1 = require("./public-categories.query");
const public_budgets_query_1 = require("./public-budgets.query");
const public_idempotency_util_1 = require("./public-idempotency.util");
const public_write_shared_1 = require("./public-write.shared");
const toCategories = (allocations) => allocations.map((a) => ({ categoryId: a.category_id, amount: Number(a.amount) }));
function toInternalBudgetCreateDto(body, opts) {
    return {
        localId: opts.idempotencyKey,
        name: body.name,
        amount: Number(body.amount),
        currencyCode: body.currency ?? opts.baseCurrency,
        period: body.period,
        startDate: body.start_date,
        endDate: body.end_date,
        alertThreshold: body.alert_threshold,
        categories: body.allocations ? toCategories(body.allocations) : undefined,
    };
}
function toInternalBudgetUpdateDto(body) {
    const dto = {};
    if (body.name !== undefined)
        dto.name = body.name;
    if (body.amount !== undefined)
        dto.amount = Number(body.amount);
    if (body.currency !== undefined)
        dto.currencyCode = body.currency;
    if (body.period !== undefined)
        dto.period = body.period;
    if (body.start_date !== undefined)
        dto.startDate = body.start_date;
    if (body.end_date !== undefined)
        dto.endDate = body.end_date;
    if (body.alert_threshold !== undefined)
        dto.alertThreshold = body.alert_threshold;
    if (body.allocations !== undefined)
        dto.categories = toCategories(body.allocations);
    return dto;
}
let PublicBudgetWriteAdapter = class PublicBudgetWriteAdapter {
    constructor(prisma, budgets) {
        this.prisma = prisma;
        this.budgets = budgets;
    }
    async assertAllocations(accountId, allocations) {
        if (!allocations || allocations.length === 0)
            return;
        const ok = await Promise.all(allocations.map((a) => (0, public_categories_query_1.isPublicCategory)(this.prisma, accountId, a.category_id, 'expense')));
        const fields = {};
        const add = (i, message) => {
            (fields[`allocations[${i}].category_id`] ??= []).push(message);
        };
        ok.forEach((valid, i) => {
            if (!valid)
                add(i, "category_id must be one of this account's expense categories");
        });
        const seen = new Set();
        allocations.forEach((a, i) => {
            const id = a.category_id.toLowerCase();
            if (seen.has(id))
                add(i, 'duplicate category_id');
            seen.add(id);
        });
        if (Object.keys(fields).length > 0) {
            throw new public_api_error_1.PublicApiError(422, 'validation_failed', 'The request references records that are not in this account.', { fields });
        }
    }
    async create(ctx, rawKey, body) {
        const key = (0, public_write_shared_1.parseIdempotencyKey)(rawKey);
        const existingId = await (0, public_idempotency_util_1.findOwnByIdempotencyKey)(this.prisma.budget, ctx, key, {
            noun: 'budget',
            hasPlanned: false,
        });
        if (existingId)
            return { id: existingId, isNew: false };
        await this.assertAllocations(ctx.accountId, body.allocations);
        const baseCurrency = body.currency ?? (await (0, public_write_shared_1.fetchAccountCurrency)(this.prisma, ctx.accountId));
        const dto = toInternalBudgetCreateDto(body, { idempotencyKey: key, baseCurrency });
        const { budget, isNew } = await this.budgets.createWithStatus(ctx.accountId, ctx.userId, dto, {
            createdByOAuthClientId: ctx.clientDbId,
        });
        if (!budget)
            throw new Error('BudgetsService.createWithStatus returned no budget');
        return { id: budget.id, isNew };
    }
    async update(ctx, id, body) {
        const budgetId = await (0, public_budgets_query_1.requirePublicBudgetId)(this.prisma, ctx.accountId, id);
        await this.assertAllocations(ctx.accountId, body.allocations);
        await this.budgets.update(ctx.accountId, budgetId, toInternalBudgetUpdateDto(body));
        return { id: budgetId };
    }
    async remove(ctx, id) {
        const budgetId = await (0, public_budgets_query_1.requirePublicBudgetId)(this.prisma, ctx.accountId, id);
        await this.budgets.remove(ctx.accountId, budgetId);
    }
};
exports.PublicBudgetWriteAdapter = PublicBudgetWriteAdapter;
exports.PublicBudgetWriteAdapter = PublicBudgetWriteAdapter = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        budgets_service_1.BudgetsService])
], PublicBudgetWriteAdapter);
//# sourceMappingURL=public-budget-write.adapter.js.map