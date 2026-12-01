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
exports.TagsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const embedding_service_1 = require("../ai/services/embedding.service");
const expense_touch_util_1 = require("../expenses/expense-touch.util");
const income_touch_util_1 = require("../incomes/income-touch.util");
let TagsService = class TagsService {
    constructor(prisma, embeddingService) {
        this.prisma = prisma;
        this.embeddingService = embeddingService;
    }
    async findAll(accountId) {
        return this.prisma.tag.findMany({
            where: {
                accountId,
                isDeleted: false,
            },
            orderBy: {
                usageCount: 'desc',
            },
        });
    }
    async findOne(accountId, id) {
        const tag = await this.prisma.tag.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
        });
        if (!tag) {
            throw new common_1.NotFoundException('Tag not found');
        }
        return tag;
    }
    async resolveExpensePk(accountId, idOrClientId) {
        const e = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        return e?.id ?? null;
    }
    async resolveIncomePk(accountId, idOrClientId) {
        const i = await this.prisma.income.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        return i?.id ?? null;
    }
    async create(accountId, userId, dto) {
        void userId;
        const created = await this.prisma.tag.upsert({
            where: { accountId_name: { accountId, name: dto.name } },
            create: {
                accountId,
                name: dto.name,
                color: dto.color,
                icon: dto.icon,
                clientId: dto.clientId,
                usageCount: 0,
            },
            update: {},
        });
        let result = created;
        if (dto.clientId && created.clientId == null) {
            result = await this.prisma.tag.update({ where: { id: created.id }, data: { clientId: dto.clientId } });
        }
        void this.embeddingService.embedAndStore('tag', result.id, result.name);
        return result;
    }
    async update(accountId, id, dto) {
        const existing = await this.findOne(accountId, id);
        const updated = await this.prisma.tag.update({
            where: { id: existing.id },
            data: {
                name: dto.name,
                color: dto.color,
                icon: dto.icon,
            },
        });
        if (dto.name && dto.name !== existing.name) {
            void this.embeddingService.embedAndStore('tag', updated.id, updated.name);
        }
        return updated;
    }
    async remove(accountId, id) {
        const existing = await this.findOne(accountId, id);
        return this.prisma.tag.update({
            where: { id: existing.id },
            data: {
                isDeleted: true,
            },
        });
    }
    async addToExpense(accountId, tagId, expenseId) {
        const tag = await this.findOne(accountId, tagId);
        const expensePk = await this.resolveExpensePk(accountId, expenseId);
        if (!expensePk) {
            throw new common_1.NotFoundException('Expense not found');
        }
        await this.prisma.expenseTag.upsert({
            where: {
                expenseId_tagId: { expenseId: expensePk, tagId: tag.id },
            },
            update: {
                isDeleted: false,
            },
            create: {
                expenseId: expensePk,
                tagId: tag.id,
            },
        });
        await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: expensePk });
        await this.prisma.tag.update({
            where: { id: tag.id },
            data: {
                usageCount: {
                    increment: 1,
                },
            },
        });
        return { success: true };
    }
    async removeFromExpense(accountId, tagId, expenseId) {
        const tag = await this.findOne(accountId, tagId);
        const expensePk = await this.resolveExpensePk(accountId, expenseId);
        if (!expensePk) {
            throw new common_1.NotFoundException('Expense not found');
        }
        const expenseTag = await this.prisma.expenseTag.findUnique({
            where: { expenseId_tagId: { expenseId: expensePk, tagId: tag.id } },
        });
        if (expenseTag) {
            await this.prisma.expenseTag.update({
                where: { expenseId_tagId: { expenseId: expensePk, tagId: tag.id } },
                data: {
                    isDeleted: true,
                },
            });
            await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: expensePk });
            await this.prisma.tag.update({
                where: { id: tag.id },
                data: {
                    usageCount: {
                        decrement: 1,
                    },
                },
            });
        }
        return { success: true };
    }
    async addToIncome(accountId, tagId, incomeId) {
        const tag = await this.findOne(accountId, tagId);
        const incomePk = await this.resolveIncomePk(accountId, incomeId);
        if (!incomePk) {
            throw new common_1.NotFoundException('Income not found');
        }
        await this.prisma.incomeTag.upsert({
            where: {
                incomeId_tagId: { incomeId: incomePk, tagId: tag.id },
            },
            update: {
                isDeleted: false,
            },
            create: {
                incomeId: incomePk,
                tagId: tag.id,
            },
        });
        await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { id: incomePk });
        await this.prisma.tag.update({
            where: { id: tag.id },
            data: {
                usageCount: {
                    increment: 1,
                },
            },
        });
        return { success: true };
    }
    async removeFromIncome(accountId, tagId, incomeId) {
        const tag = await this.findOne(accountId, tagId);
        const incomePk = await this.resolveIncomePk(accountId, incomeId);
        if (!incomePk) {
            throw new common_1.NotFoundException('Income not found');
        }
        const incomeTag = await this.prisma.incomeTag.findUnique({
            where: { incomeId_tagId: { incomeId: incomePk, tagId: tag.id } },
        });
        if (incomeTag) {
            await this.prisma.incomeTag.update({
                where: { incomeId_tagId: { incomeId: incomePk, tagId: tag.id } },
                data: {
                    isDeleted: true,
                },
            });
            await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { id: incomePk });
            await this.prisma.tag.update({
                where: { id: tag.id },
                data: {
                    usageCount: {
                        decrement: 1,
                    },
                },
            });
        }
        return { success: true };
    }
    async getTagsForExpense(expenseId) {
        const expenseTags = await this.prisma.expenseTag.findMany({
            where: {
                expenseId,
                isDeleted: false,
            },
            include: {
                tag: true,
            },
        });
        return expenseTags.map((et) => et.tag);
    }
    async getTagsForIncome(incomeId) {
        const incomeTags = await this.prisma.incomeTag.findMany({
            where: {
                incomeId,
                isDeleted: false,
            },
            include: {
                tag: true,
            },
        });
        return incomeTags.map((it) => it.tag);
    }
};
exports.TagsService = TagsService;
exports.TagsService = TagsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService])
], TagsService);
//# sourceMappingURL=tags.service.js.map