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
var IncomesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IncomesService = void 0;
const transaction_revisions_service_1 = require("../transaction-revisions/transaction-revisions.service");
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const gamification_service_1 = require("../gamification/gamification.service");
const family_feed_service_1 = require("../family-feed/family-feed.service");
const wallet_currency_service_1 = require("../wallet/wallet-currency.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const group_budget_mirror_service_1 = require("../groups/group-budget-mirror.service");
const user_context_builder_service_1 = require("../ai/services/user-context-builder.service");
const expense_category_resolver_util_1 = require("../expenses/expense-category-resolver.util");
const child_resolver_util_1 = require("../children/child-resolver.util");
const incomeInclude = {
    category: true,
    incomeTags: { where: { isDeleted: false }, include: { tag: true } },
    projectIncomes: { where: { isDeleted: false }, include: { project: true } },
    user: { select: { name: true } },
    createdByOAuthClient: { select: { clientId: true, name: true } },
};
let IncomesService = IncomesService_1 = class IncomesService {
    constructor(prisma, cache, gamificationService, familyFeed, walletCurrency, groupMirror, revisions) {
        this.prisma = prisma;
        this.cache = cache;
        this.gamificationService = gamificationService;
        this.familyFeed = familyFeed;
        this.walletCurrency = walletCurrency;
        this.groupMirror = groupMirror;
        this.revisions = revisions;
        this.logger = new common_1.Logger(IncomesService_1.name);
    }
    toIncomeResponse(income) {
        const { user, createdByOAuthClient, createdByOAuthClientId: _dbClientId, ...rest } = income;
        return {
            ...rest,
            createdByUserName: user?.name ?? null,
            createdByApp: createdByOAuthClient
                ? { id: createdByOAuthClient.clientId, name: createdByOAuthClient.name }
                : null,
        };
    }
    async resolveCategoryId(categoryId, accountId, fallbackName) {
        return (0, expense_category_resolver_util_1.resolveExpenseCategoryId)(this.prisma, categoryId, accountId, 'income', fallbackName);
    }
    async create(accountId, userId, dto, opts = {}) {
        return (await this.createWithStatus(accountId, userId, dto, opts)).income;
    }
    async createWithStatus(accountId, userId, dto, opts = {}) {
        let isNew = true;
        const result = await this.prisma.$transaction(async (tx) => {
            const existing = await tx.income.findUnique({
                where: { accountId_clientId: { accountId, clientId: dto.localId } },
                select: { id: true },
            });
            isNew = !existing;
            const resolvedCategoryId = await this.resolveCategoryId(dto.categoryId, accountId, dto.categoryName);
            const childBenefitChildId = await (0, child_resolver_util_1.resolveChildIdForWrite)(tx, accountId, dto.childBenefitChildId);
            const incomeData = {
                accountId,
                userId,
                clientId: dto.localId,
                amount: dto.amount,
                currencyCode: dto.currencyCode,
                description: dto.description,
                notes: dto.notes,
                categoryId: resolvedCategoryId,
                date: new Date(dto.date),
                source: dto.source ?? 'manual',
                isDebt: dto.isDebt ?? false,
                isDebtRepayment: dto.isDebtRepayment ?? false,
                debtContactName: dto.debtContactName,
                debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
                relatedDebtExpenseId: dto.relatedDebtExpenseId,
                childBenefitChildId: childBenefitChildId ?? null,
                ...(opts.createdByOAuthClientId && { createdByOAuthClientId: opts.createdByOAuthClientId }),
                ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
                ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
            };
            const incomeUpdateData = {
                amount: dto.amount,
                currencyCode: dto.currencyCode,
                description: dto.description,
                notes: dto.notes,
                categoryId: resolvedCategoryId,
                date: new Date(dto.date),
                isDeleted: false,
                isDebt: dto.isDebt ?? false,
                isDebtRepayment: dto.isDebtRepayment ?? false,
                debtContactName: dto.debtContactName,
                debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
                relatedDebtExpenseId: dto.relatedDebtExpenseId,
                childBenefitChildId,
                ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
                ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
            };
            const income = await tx.income.upsert({
                where: { accountId_clientId: { accountId, clientId: dto.localId } },
                create: incomeData,
                update: incomeUpdateData,
                include: { category: true },
            });
            if (dto.tagIds && dto.tagIds.length > 0) {
                const existingTags = await tx.tag.findMany({
                    where: { accountId, id: { in: dto.tagIds } },
                    select: { id: true },
                });
                const validTagIds = existingTags.map((t) => t.id);
                if (validTagIds.length > 0) {
                    await tx.incomeTag.createMany({
                        data: validTagIds.map((tagId) => ({
                            incomeId: income.id,
                            tagId,
                        })),
                        skipDuplicates: true,
                    });
                    await tx.tag.updateMany({
                        where: { id: { in: validTagIds } },
                        data: { usageCount: { increment: 1 } },
                    });
                }
            }
            if (dto.projectId) {
                const project = await tx.project.findFirst({
                    where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
                    select: { id: true },
                });
                if (project) {
                    await tx.projectIncome.upsert({
                        where: { projectId_incomeId: { projectId: project.id, incomeId: income.id } },
                        create: { projectId: project.id, incomeId: income.id },
                        update: { isDeleted: false },
                    });
                }
            }
            const full = await tx.income.findUnique({
                where: { id: income.id },
                include: incomeInclude,
            });
            return full ? this.toIncomeResponse(full) : full;
        });
        this.gamificationService
            .checkAchievements(accountId, userId)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.checkAchievements'));
        this.cache.del((0, user_context_builder_service_1.ucKey)(accountId)).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.invalidateUserContextCache'));
        this.cache
            .delByPrefix(`chart:${accountId}:`)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.invalidateChartCache'));
        if (result) {
            void this.familyFeed
                ?.recordEvent(accountId, userId, 'INCOME_ADDED', result.id, {
                amount: Number(result.amount),
                currency: result.currencyCode,
            })
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.recordEvent'));
            void this.walletCurrency
                ?.ensureCurrencies(accountId, userId, [result.currencyCode])
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.ensureCurrencies'));
            this.groupMirror?.afterPersonalWrite(accountId, userId);
        }
        return { income: result, isNew };
    }
    async findAll(accountId, filters) {
        const { page = 1, limit = 20, startDate, endDate, categoryId, search } = filters;
        const skip = (page - 1) * limit;
        const where = {
            accountId,
            isDeleted: false,
        };
        if (startDate || endDate) {
            const dateFilter = {};
            if (startDate)
                dateFilter.gte = new Date(startDate);
            if (endDate)
                dateFilter.lte = new Date(endDate);
            where.date = dateFilter;
        }
        if (categoryId) {
            where.categoryId = categoryId;
        }
        if (search) {
            where.OR = [
                { description: { contains: search, mode: 'insensitive' } },
                { notes: { contains: search, mode: 'insensitive' } },
            ];
        }
        if (filters.isDebt !== undefined) {
            where.isDebt = filters.isDebt;
        }
        if (filters.isDebtRepayment !== undefined) {
            where.isDebtRepayment = filters.isDebtRepayment;
        }
        const [incomes, total] = await Promise.all([
            this.prisma.income.findMany({
                where,
                include: incomeInclude,
                orderBy: { date: 'desc' },
                skip,
                take: limit,
            }),
            this.prisma.income.count({ where }),
        ]);
        return {
            data: incomes.map(i => this.toIncomeResponse(i)),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
                hasNext: page * limit < total,
                hasPrev: page > 1,
            },
        };
    }
    async findOne(accountId, id) {
        const income = await this.prisma.income.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
            include: incomeInclude,
        });
        if (!income) {
            throw new common_1.NotFoundException('Income not found');
        }
        return this.toIncomeResponse(income);
    }
    async update(accountId, id, dto, editorUserId) {
        const income = await this.findOne(accountId, id);
        const resolvedCategoryId = await (0, expense_category_resolver_util_1.resolveCategoryIdForUpdate)(this.prisma, dto.categoryId, accountId, 'income');
        const childBenefitChildId = await (0, child_resolver_util_1.resolveChildIdForWrite)(this.prisma, accountId, dto.childBenefitChildId);
        const result = await this.prisma.$transaction(async (tx) => {
            const incomeUpdData = {
                amount: dto.amount,
                currencyCode: dto.currencyCode,
                description: dto.description,
                notes: dto.notes,
                categoryId: resolvedCategoryId,
                date: dto.date ? new Date(dto.date) : undefined,
                isDebt: dto.isDebt,
                isDebtRepayment: dto.isDebtRepayment,
                debtContactName: dto.debtContactName,
                debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : dto.debtDueDate === null ? null : undefined,
                relatedDebtExpenseId: dto.relatedDebtExpenseId,
                childBenefitChildId,
                syncVersion: { increment: 1 },
                ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
                ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
            };
            await tx.income.update({
                where: { id: income.id },
                data: incomeUpdData,
            });
            if (dto.tagIds !== undefined) {
                await tx.incomeTag.updateMany({
                    where: { incomeId: income.id, isDeleted: false },
                    data: { isDeleted: true },
                });
                if (dto.tagIds.length > 0) {
                    const existingTags = await tx.tag.findMany({
                        where: { accountId, id: { in: dto.tagIds } },
                        select: { id: true },
                    });
                    const validTagIds = existingTags.map((t) => t.id);
                    if (validTagIds.length > 0) {
                        await tx.incomeTag.createMany({
                            data: validTagIds.map((tagId) => ({
                                incomeId: income.id,
                                tagId,
                            })),
                            skipDuplicates: true,
                        });
                        await tx.incomeTag.updateMany({
                            where: { incomeId: income.id, tagId: { in: validTagIds } },
                            data: { isDeleted: false },
                        });
                        await tx.tag.updateMany({
                            where: { id: { in: validTagIds } },
                            data: { usageCount: { increment: 1 } },
                        });
                    }
                }
            }
            if (dto.projectId !== undefined) {
                await tx.projectIncome.updateMany({
                    where: { incomeId: income.id, isDeleted: false },
                    data: { isDeleted: true },
                });
                if (dto.projectId) {
                    const project = await tx.project.findFirst({
                        where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
                        select: { id: true },
                    });
                    if (project) {
                        await tx.projectIncome.upsert({
                            where: { projectId_incomeId: { projectId: project.id, incomeId: income.id } },
                            create: { projectId: project.id, incomeId: income.id },
                            update: { isDeleted: false },
                        });
                    }
                }
            }
            const updated = await tx.income.findUnique({
                where: { id: income.id },
                include: incomeInclude,
            });
            await this.revisions?.record(tx, {
                accountId,
                userId: editorUserId,
                entityType: 'income',
                entityId: income.id,
                before: income,
                after: updated,
            });
            return updated ? this.toIncomeResponse(updated) : updated;
        });
        this.cache.del((0, user_context_builder_service_1.ucKey)(accountId)).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.invalidateUserContextCache'));
        this.cache
            .delByPrefix(`chart:${accountId}:`)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.invalidateChartCache'));
        return result;
    }
    async remove(accountId, id) {
        const income = await this.findOne(accountId, id);
        await this.prisma.income.update({
            where: { id: income.id },
            data: {
                isDeleted: true,
                syncVersion: { increment: 1 },
            },
        });
        this.cache.del((0, user_context_builder_service_1.ucKey)(accountId)).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.invalidateUserContextCache'));
        this.cache
            .delByPrefix(`chart:${accountId}:`)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomesService.invalidateChartCache'));
        return { success: true };
    }
    async getByClientId(accountId, clientId) {
        return this.prisma.income.findUnique({
            where: { accountId_clientId: { accountId, clientId } },
        });
    }
};
exports.IncomesService = IncomesService;
exports.IncomesService = IncomesService = IncomesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Optional)()),
    __param(4, (0, common_1.Optional)()),
    __param(5, (0, common_1.Optional)()),
    __param(6, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        gamification_service_1.GamificationService,
        family_feed_service_1.FamilyFeedService,
        wallet_currency_service_1.WalletCurrencyService,
        group_budget_mirror_service_1.GroupBudgetMirrorService,
        transaction_revisions_service_1.TransactionRevisionsService])
], IncomesService);
//# sourceMappingURL=incomes.service.js.map