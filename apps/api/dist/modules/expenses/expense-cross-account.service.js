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
var ExpenseCrossAccountService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpenseCrossAccountService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const expense_cache_util_1 = require("./expense-cache.util");
const product_rules_service_1 = require("../merchant-rules/product-rules.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
let ExpenseCrossAccountService = ExpenseCrossAccountService_1 = class ExpenseCrossAccountService {
    constructor(prisma, anomalyService, cacheService, productRules) {
        this.prisma = prisma;
        this.anomalyService = anomalyService;
        this.cacheService = cacheService;
        this.productRules = productRules;
        this.logger = new common_1.Logger(ExpenseCrossAccountService_1.name);
    }
    async mergeExpenses(accountId, _userId, dto) {
        const { keepId, mergeId, fieldChoices } = dto;
        if (keepId === mergeId) {
            throw new common_1.BadRequestException('keepId and mergeId must be different');
        }
        const result = await this.prisma.$transaction(async (tx) => {
            const [keepRow, mergeRow] = await Promise.all([
                tx.expense.findFirst({
                    where: { accountId, isDeleted: false, OR: [{ id: keepId }, { clientId: keepId }] },
                    include: {
                        items: { where: { isDeleted: false }, select: { id: true } },
                        expenseTags: { where: { isDeleted: false }, select: { tagId: true } },
                        projectExpenses: { where: { isDeleted: false }, select: { projectId: true } },
                    },
                }),
                tx.expense.findFirst({
                    where: { accountId, isDeleted: false, OR: [{ id: mergeId }, { clientId: mergeId }] },
                    include: {
                        items: { where: { isDeleted: false }, select: { id: true } },
                        expenseTags: { where: { isDeleted: false }, select: { tagId: true } },
                        projectExpenses: { where: { isDeleted: false }, select: { projectId: true } },
                    },
                }),
            ]);
            if (!keepRow)
                throw new common_1.NotFoundException(`Expense to keep not found: ${keepId}`);
            if (!mergeRow)
                throw new common_1.NotFoundException(`Expense to merge not found: ${mergeId}`);
            if (keepRow.accountId !== accountId || mergeRow.accountId !== accountId) {
                throw new common_1.NotFoundException('One or both expenses do not belong to this account');
            }
            const now = new Date();
            const carriedFields = {};
            if ((fieldChoices?.merchant === true || !keepRow.merchant) && mergeRow.merchant) {
                carriedFields.merchant = mergeRow.merchant;
            }
            if ((fieldChoices?.notes === true || !keepRow.notes) && mergeRow.notes) {
                carriedFields.notes = mergeRow.notes;
            }
            if ((fieldChoices?.categoryId === true || !keepRow.categoryId) && mergeRow.categoryId) {
                carriedFields.categoryId = mergeRow.categoryId;
            }
            if ((fieldChoices?.receiptImage === true || !keepRow.receiptImage) && mergeRow.receiptImage) {
                carriedFields.receiptImage = mergeRow.receiptImage;
                carriedFields.receiptMimeType = mergeRow.receiptMimeType;
                await tx.expenseReceiptPart.deleteMany({ where: { expenseId: keepRow.id } });
                await tx.expenseReceiptPart.updateMany({
                    where: { expenseId: mergeRow.id },
                    data: { expenseId: keepRow.id },
                });
            }
            const existingTagIds = new Set(keepRow.expenseTags.map((et) => et.tagId));
            for (const et of mergeRow.expenseTags) {
                if (!existingTagIds.has(et.tagId)) {
                    await tx.expenseTag.upsert({
                        where: { expenseId_tagId: { expenseId: keepRow.id, tagId: et.tagId } },
                        create: { expenseId: keepRow.id, tagId: et.tagId },
                        update: {},
                    });
                }
            }
            const keepHasProject = keepRow.projectExpenses.length > 0;
            if ((fieldChoices?.projectId === true || !keepHasProject) && mergeRow.projectExpenses.length > 0) {
                for (const pe of mergeRow.projectExpenses) {
                    await tx.projectExpense.upsert({
                        where: { projectId_expenseId: { projectId: pe.projectId, expenseId: keepRow.id } },
                        create: { projectId: pe.projectId, expenseId: keepRow.id },
                        update: { isDeleted: false },
                    });
                }
            }
            if (keepRow.items.length === 0 && mergeRow.items.length > 0) {
                await tx.expenseItem.updateMany({
                    where: { id: { in: mergeRow.items.map((it) => it.id) } },
                    data: { expenseId: keepRow.id, syncVersion: { increment: 1 } },
                });
            }
            await tx.expense.update({
                where: { id: mergeRow.id },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            });
            await tx.expense.update({
                where: { id: keepRow.id },
                data: { ...carriedFields, syncVersion: { increment: 1 }, updatedAt: now },
            });
            return { keptId: keepRow.id, mergedId: mergeRow.id };
        });
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, accountId);
        void this.anomalyService.dismissForExpense(accountId, result.mergedId);
        return result;
    }
    async moveToAccount(sourceAccountId, userId, id, dto) {
        const targetAccountId = dto.targetAccountId;
        if (targetAccountId === sourceAccountId) {
            throw new common_1.BadRequestException('Target account must differ from the current account');
        }
        const expense = await this.prisma.expense.findFirst({
            where: { accountId: sourceAccountId, isDeleted: false, OR: [{ id }, { clientId: id }] },
            select: { id: true, clientId: true, categoryId: true, encryptedPayload: true, source: true, groupCashLink: { select: { id: true } } },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        if (expense.source === 'group' || expense.groupCashLink) {
            throw new common_1.BadRequestException({ code: 'EXPENSE_LINKED', message: 'This expense is tied to a group and cannot be moved' });
        }
        if (expense.encryptedPayload != null) {
            throw new common_1.BadRequestException('Encrypted expenses cannot be moved between accounts');
        }
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: targetAccountId, userId } },
            select: { role: true },
        });
        if (!membership) {
            throw new common_1.ForbiddenException('Not a member of the target account');
        }
        if (membership.role === 'viewer') {
            throw new common_1.ForbiddenException('You have view-only access to the target account');
        }
        const remappedCategoryId = expense.categoryId
            ? await this.remapCategory(expense.categoryId, targetAccountId)
            : null;
        const items = await this.prisma.expenseItem.findMany({
            where: { expenseId: expense.id, isDeleted: false, categoryId: { not: null } },
            select: { description: true, canonicalName: true, categoryId: true },
        });
        const sourceRules = items
            .map((i) => ({
            ruleKey: (i.description?.trim() || i.canonicalName?.trim() || ''),
            categoryId: i.categoryId,
        }))
            .filter((r) => r.ruleKey);
        const itemCategoryMap = new Map();
        for (const sourceId of new Set(items.map((i) => i.categoryId))) {
            itemCategoryMap.set(sourceId, await this.remapCategory(sourceId, targetAccountId));
        }
        let keepClientId = true;
        if (expense.clientId) {
            const clash = await this.prisma.expense.findFirst({
                where: { accountId: targetAccountId, clientId: expense.clientId, id: { not: expense.id } },
                select: { id: true },
            });
            if (clash)
                keepClientId = false;
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.expenseTag.updateMany({
                where: { expenseId: expense.id, isDeleted: false },
                data: { isDeleted: true },
            });
            await tx.projectExpense.updateMany({
                where: { expenseId: expense.id, isDeleted: false },
                data: { isDeleted: true },
            });
            await tx.expenseCategorySplit.updateMany({
                where: { expenseId: expense.id, isDeleted: false },
                data: { isDeleted: true },
            });
            await tx.tripExpenseShare.deleteMany({ where: { expenseId: expense.id } });
            await tx.expenseChild.updateMany({
                where: { expenseId: expense.id, isDeleted: false },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            });
            await tx.expenseItem.updateMany({
                where: { expenseId: expense.id, childId: { not: null } },
                data: { childId: null, syncVersion: { increment: 1 } },
            });
            for (const [sourceId, targetId] of itemCategoryMap) {
                await tx.expenseItem.updateMany({
                    where: { expenseId: expense.id, isDeleted: false, categoryId: sourceId },
                    data: { categoryId: targetId, syncVersion: { increment: 1 } },
                });
            }
            const moveData = {
                accountId: targetAccountId,
                categoryId: remappedCategoryId,
                syncVersion: { increment: 1 },
            };
            if (!keepClientId)
                moveData.clientId = (0, crypto_1.randomUUID)();
            await tx.expense.update({ where: { id: expense.id }, data: moveData });
        });
        await Promise.all([
            (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, sourceAccountId),
            (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, targetAccountId),
        ]);
        void this.anomalyService.dismissForExpense(sourceAccountId, expense.id);
        void this.forgetSourceRules(sourceAccountId, sourceRules).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCrossAccountService.forgetSourceRules'));
        return { id: expense.id, accountId: targetAccountId, categoryId: remappedCategoryId };
    }
    async remapCategory(sourceCategoryId, targetAccountId) {
        const source = await this.prisma.category.findUnique({
            where: { id: sourceCategoryId },
            select: { name: true },
        });
        if (!source?.name)
            return null;
        const match = await this.prisma.category.findFirst({
            where: {
                accountId: targetAccountId,
                isDeleted: false,
                name: { equals: source.name, mode: 'insensitive' },
            },
            select: { id: true },
        });
        return match?.id ?? null;
    }
    async forgetSourceRules(sourceAccountId, rules) {
        if (!this.productRules)
            return;
        if (rules.length > 0)
            await this.productRules.forgetRules(sourceAccountId, rules);
    }
};
exports.ExpenseCrossAccountService = ExpenseCrossAccountService;
exports.ExpenseCrossAccountService = ExpenseCrossAccountService = ExpenseCrossAccountService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        anomaly_service_1.AnomalyService,
        cache_service_1.CacheService,
        product_rules_service_1.ProductRulesService])
], ExpenseCrossAccountService);
//# sourceMappingURL=expense-cross-account.service.js.map