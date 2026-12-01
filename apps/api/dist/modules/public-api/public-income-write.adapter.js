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
exports.PublicIncomeWriteAdapter = void 0;
exports.toInternalIncomeCreateDto = toInternalIncomeCreateDto;
exports.toInternalIncomeUpdateDto = toInternalIncomeUpdateDto;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const incomes_service_1 = require("../incomes/incomes.service");
const public_api_error_1 = require("./public-api-error");
const public_write_shared_1 = require("./public-write.shared");
const public_incomes_query_1 = require("./public-incomes.query");
const public_idempotency_util_1 = require("./public-idempotency.util");
function toInternalIncomeCreateDto(body, opts) {
    return {
        localId: opts.idempotencyKey,
        amount: Number(body.amount),
        currencyCode: body.currency ?? opts.baseCurrency,
        date: body.date,
        categoryId: body.category_id,
        description: body.description,
        notes: body.notes,
        tagIds: body.tag_ids,
        projectId: body.project_id,
        source: 'api',
    };
}
function toInternalIncomeUpdateDto(body) {
    const dto = {};
    const clearable = (v) => v;
    if (body.amount !== undefined)
        dto.amount = Number(body.amount);
    if (body.currency !== undefined)
        dto.currencyCode = body.currency;
    if (body.date !== undefined)
        dto.date = body.date;
    if (body.category_id !== undefined)
        dto.categoryId = clearable(body.category_id);
    if (body.description !== undefined)
        dto.description = clearable(body.description);
    if (body.notes !== undefined)
        dto.notes = clearable(body.notes);
    if (body.tag_ids !== undefined)
        dto.tagIds = body.tag_ids;
    if (body.project_id !== undefined)
        dto.projectId = body.project_id;
    return dto;
}
function assertNotTransferLeg(row, verb) {
    if (row.linkedTransfer) {
        throw new public_api_error_1.PublicApiError(422, 'validation_failed', `This income is one side of a transfer between accounts and cannot be ${verb} on its own; manage the transfer in the app.`);
    }
}
let PublicIncomeWriteAdapter = class PublicIncomeWriteAdapter {
    constructor(prisma, incomes) {
        this.prisma = prisma;
        this.incomes = incomes;
    }
    async create(ctx, rawKey, body) {
        const key = (0, public_write_shared_1.parseIdempotencyKey)(rawKey);
        const existingId = await (0, public_idempotency_util_1.findOwnByIdempotencyKey)(this.prisma.income, ctx, key, {
            noun: 'income',
            hasPlanned: false,
        });
        if (existingId)
            return { id: existingId, isNew: false };
        await (0, public_write_shared_1.assertReferencesBelongToAccount)(this.prisma, ctx.accountId, body, {
            categoryType: 'income',
        });
        const baseCurrency = body.currency ?? (await (0, public_write_shared_1.fetchAccountCurrency)(this.prisma, ctx.accountId));
        const dto = toInternalIncomeCreateDto(body, { idempotencyKey: key, baseCurrency });
        const { income, isNew } = await this.incomes.createWithStatus(ctx.accountId, ctx.userId, dto, {
            createdByOAuthClientId: ctx.clientDbId,
        });
        if (!income)
            throw new Error('IncomesService.createWithStatus returned no income');
        return { id: income.id, isNew };
    }
    async update(ctx, id, body) {
        const row = await (0, public_incomes_query_1.getPublicIncome)(this.prisma, ctx.accountId, id);
        assertNotTransferLeg(row, 'edited');
        await (0, public_write_shared_1.assertReferencesBelongToAccount)(this.prisma, ctx.accountId, body, {
            categoryType: 'income',
        });
        await this.incomes.update(ctx.accountId, row.id, toInternalIncomeUpdateDto(body));
        return { id: row.id };
    }
    async remove(ctx, id) {
        const row = await (0, public_incomes_query_1.getPublicIncome)(this.prisma, ctx.accountId, id);
        assertNotTransferLeg(row, 'deleted');
        await this.incomes.remove(ctx.accountId, row.id);
    }
};
exports.PublicIncomeWriteAdapter = PublicIncomeWriteAdapter;
exports.PublicIncomeWriteAdapter = PublicIncomeWriteAdapter = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        incomes_service_1.IncomesService])
], PublicIncomeWriteAdapter);
//# sourceMappingURL=public-income-write.adapter.js.map