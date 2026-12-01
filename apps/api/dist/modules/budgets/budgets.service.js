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
var BudgetsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BudgetsService = exports.computeBudgetPeriod = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const gamification_service_1 = require("../gamification/gamification.service");
const cache_service_1 = require("../../common/cache/cache.service");
const budget_period_util_1 = require("./budget-period.util");
Object.defineProperty(exports, "computeBudgetPeriod", { enumerable: true, get: function () { return budget_period_util_1.computeBudgetPeriod; } });
const budget_projection_1 = require("../../common/utils/budget-projection");
const financial_month_1 = require("../../common/utils/financial-month");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const category_attribution_1 = require("../../common/utils/category-attribution");
const expense_filters_1 = require("../../common/utils/expense-filters");
const refund_netting_1 = require("../../common/utils/refund-netting");
const category_tree_1 = require("../../common/utils/category-tree");
const budget_category_tree_util_1 = require("./budget-category-tree.util");
const CATEGORY_ALLOCATIONS_INCLUDE = {
    categoryAllocations: {
        where: { isDeleted: false },
        include: { category: true },
    },
};
let BudgetsService = BudgetsService_1 = class BudgetsService {
    constructor(prisma, gamificationService, cacheService) {
        this.prisma = prisma;
        this.gamificationService = gamificationService;
        this.cacheService = cacheService;
        this.logger = new common_1.Logger(BudgetsService_1.name);
    }
    invalidateChatCache(accountId) {
        if (!accountId)
            return;
        void this.cacheService.delByPrefix(`chat:get_budget_status:${accountId}:`);
    }
    async resolveCategoryId(categoryId, accountId) {
        if (!categoryId)
            return null;
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(categoryId)) {
            const cat = await this.prisma.category.findFirst({
                where: { id: categoryId, OR: [{ accountId }, { accountId: null }] },
                select: { id: true },
            });
            if (cat)
                return cat.id;
            const byClientId = await this.prisma.category.findFirst({
                where: { accountId, clientId: categoryId },
                select: { id: true },
            });
            return byClientId?.id ?? null;
        }
        const category = await this.prisma.category.findFirst({
            where: {
                name: { equals: categoryId, mode: 'insensitive' },
                OR: [{ accountId }, { accountId: null }],
            },
            select: { id: true },
        });
        return category?.id ?? null;
    }
    async resolveCategoryAllocations(categories, accountId) {
        const byId = new Map();
        for (const cat of categories) {
            const resolvedId = await this.resolveCategoryId(cat.categoryId, accountId);
            if (resolvedId) {
                byId.set(resolvedId, cat.amount);
            }
        }
        return [...byId].map(([categoryId, amount]) => ({ categoryId, amount }));
    }
    findByClientId(accountId, clientId) {
        return this.prisma.budget.findUnique({
            where: { accountId_clientId: { accountId, clientId } },
            include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
        });
    }
    async create(accountId, userId, dto, opts = {}) {
        return (await this.createWithStatus(accountId, userId, dto, opts)).budget;
    }
    async createWithStatus(accountId, userId, dto, opts = {}) {
        if (dto.localId) {
            const existing = await this.findByClientId(accountId, dto.localId);
            if (existing)
                return { budget: existing, isNew: false };
        }
        try {
            const budget = await this.prisma.$transaction(async (tx) => {
                const resolvedAllocations = dto.categories && dto.categories.length > 0
                    ? await this.resolveCategoryAllocations(dto.categories, accountId)
                    : [];
                const budget = await tx.budget.create({
                    data: {
                        accountId,
                        userId,
                        clientId: dto.localId,
                        name: dto.name,
                        amount: dto.amount,
                        currencyCode: dto.currencyCode,
                        period: dto.period,
                        startDate: new Date(dto.startDate),
                        endDate: dto.endDate ? new Date(dto.endDate) : null,
                        alertThreshold: dto.alertThreshold || 80,
                        ...(opts.createdByOAuthClientId && { createdByOAuthClientId: opts.createdByOAuthClientId }),
                    },
                });
                if (resolvedAllocations.length > 0) {
                    await tx.budgetCategory.createMany({
                        data: resolvedAllocations.map((cat) => ({
                            budgetId: budget.id,
                            categoryId: cat.categoryId,
                            amount: cat.amount,
                        })),
                    });
                }
                const result = await tx.budget.findUnique({
                    where: { id: budget.id },
                    include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
                });
                this.gamificationService
                    .checkAchievements(accountId, userId)
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'BudgetsService.checkAchievements'));
                this.invalidateChatCache(accountId);
                return result;
            });
            return { budget, isNew: true };
        }
        catch (e) {
            if (e?.code === 'P2002' && dto.localId) {
                const existing = await this.findByClientId(accountId, dto.localId);
                if (existing)
                    return { budget: existing, isNew: false };
            }
            throw e;
        }
    }
    async findAll(accountId, filters = {}) {
        const where = { accountId, isDeleted: false };
        if (filters.isActive !== undefined) {
            where.isActive = filters.isActive;
        }
        return this.prisma.budget.findMany({
            where,
            include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
            orderBy: { createdAt: 'desc' },
        });
    }
    async findOne(accountId, id) {
        const budget = await this.prisma.budget.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id }, { clientId: id }] },
            include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
        });
        if (!budget) {
            throw new common_1.NotFoundException('Budget not found');
        }
        return budget;
    }
    async update(accountId, id, dto) {
        const budget = await this.findOne(accountId, id);
        return this.prisma.$transaction(async (tx) => {
            const { categories, categoryId: _ignoredLegacy, ...budgetFields } = dto;
            await tx.budget.update({
                where: { id: budget.id },
                data: {
                    ...budgetFields,
                    startDate: dto.startDate ? new Date(dto.startDate) : undefined,
                    endDate: dto.endDate ? new Date(dto.endDate) : undefined,
                    syncVersion: { increment: 1 },
                },
            });
            if (categories !== undefined) {
                await tx.budgetCategory.deleteMany({
                    where: { budgetId: budget.id },
                });
                if (categories.length > 0) {
                    const resolvedAllocations = await this.resolveCategoryAllocations(categories, accountId);
                    if (resolvedAllocations.length > 0) {
                        await tx.budgetCategory.createMany({
                            data: resolvedAllocations.map((cat) => ({
                                budgetId: budget.id,
                                categoryId: cat.categoryId,
                                amount: cat.amount,
                            })),
                        });
                    }
                }
            }
            return tx.budget.findUnique({
                where: { id: budget.id },
                include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
            });
        }).then((updated) => {
            this.invalidateChatCache(accountId);
            return updated;
        });
    }
    async remove(accountId, id) {
        const budget = await this.findOne(accountId, id);
        await this.prisma.budget.update({
            where: { id: budget.id },
            data: {
                isDeleted: true,
                syncVersion: { increment: 1 },
            },
        });
        this.invalidateChatCache(accountId);
        return { success: true };
    }
    async getHistory(accountId, id, periods = 6, anchorDay = null, now = new Date()) {
        const budget = await this.findOne(accountId, id);
        if (budget.period === 'custom')
            return [];
        const periodsCount = Math.min(Math.max(1, periods), 12);
        const allocations = budget.categoryAllocations || [];
        const hasMultiCategory = allocations.length > 0;
        const categoryIds = hasMultiCategory
            ? allocations.map((a) => a.categoryId)
            : null;
        const results = [];
        const tree = categoryIds ? await this.loadCategoryTree(accountId) : [];
        for (let i = 0; i < periodsCount; i++) {
            let ref;
            switch (budget.period) {
                case 'daily':
                    ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
                    break;
                case 'weekly':
                    ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * 7, 12);
                    break;
                case 'yearly':
                    ref = new Date(now.getFullYear() - i, now.getMonth(), 1, 12);
                    break;
                case 'monthly':
                default:
                    ref = (0, financial_month_1.shiftFinancialMonth)(now, -i, anchorDay);
                    break;
            }
            const { periodStart, periodEnd } = (0, budget_period_util_1.computeBudgetPeriod)(budget, ref, anchorDay);
            const whereExpenses = {
                accountId,
                isDeleted: false,
                isPlanned: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                currencyCode: budget.currencyCode,
                date: { gte: periodStart, lte: periodEnd },
            };
            let actual;
            if (!categoryIds) {
                const spent = await this.prisma.expense.aggregate({
                    where: whereExpenses,
                    _sum: { amount: true },
                });
                actual = Number(spent._sum?.amount || 0);
            }
            else {
                const categorySet = (0, category_tree_1.expandAllocatedCategoryIds)(categoryIds, tree);
                Object.assign(whereExpenses, (0, expense_filters_1.categoryOrSplitFilter)([...categorySet]));
                const rows = await this.prisma.expense.findMany({
                    where: whereExpenses,
                    select: {
                        amount: true,
                        categoryId: true,
                        categorySplits: {
                            where: { isDeleted: false },
                            select: { categoryId: true, amount: true },
                        },
                    },
                });
                actual = rows.reduce((sum, row) => sum + (0, category_attribution_1.attributableAmountForCategories)(row, categorySet), 0);
            }
            const refunds = await (0, refund_netting_1.loadRefundsInRange)(this.prisma, accountId, { gte: periodStart, lte: periodEnd }, budget.currencyCode);
            actual = (0, refund_netting_1.netOfRefunds)(actual, (0, refund_netting_1.sumRefunds)(refunds, categoryIds ? (0, category_tree_1.expandAllocatedCategoryIds)(categoryIds, tree) : undefined));
            const limit = Number(budget.amount);
            results.push({
                periodStart: periodStart.toISOString(),
                periodEnd: periodEnd.toISOString(),
                limit,
                actual,
                isOverBudget: actual > limit,
            });
        }
        return results.reverse();
    }
    async loadCategoryTree(accountId) {
        return (0, budget_category_tree_util_1.loadExpenseCategoryTree)(this.prisma, accountId);
    }
    async getAccountAnchorDay(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { monthAnchorDay: true },
        });
        return account?.monthAnchorDay ?? null;
    }
    async getProgress(accountId, id, anchorDay = null, now = new Date()) {
        const budget = await this.findOne(accountId, id);
        const { periodStart, periodEnd } = (0, budget_period_util_1.computeBudgetPeriod)(budget, now, anchorDay);
        const allocations = budget.categoryAllocations || [];
        const hasMultiCategory = allocations.length > 0;
        const categoryIds = hasMultiCategory
            ? allocations.map((a) => a.categoryId)
            : null;
        const whereExpenses = {
            accountId,
            isDeleted: false,
            isPlanned: false,
            ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            currencyCode: budget.currencyCode,
            date: {
                gte: periodStart,
                lte: periodEnd,
            },
        };
        let spentAmount;
        let dailyTotals;
        let spendingMap = null;
        let tree = [];
        if (!categoryIds) {
            const spent = await this.prisma.expense.aggregate({
                where: whereExpenses,
                _sum: { amount: true },
            });
            spentAmount = Number(spent._sum?.amount || 0);
            const dailyGroups = await this.prisma.expense.groupBy({
                by: ['date'],
                where: whereExpenses,
                _sum: { amount: true },
            });
            dailyTotals = dailyGroups.map((g) => Number(g._sum?.amount || 0));
        }
        else {
            tree = await this.loadCategoryTree(accountId);
            const categorySet = (0, category_tree_1.expandAllocatedCategoryIds)(categoryIds, tree);
            Object.assign(whereExpenses, (0, expense_filters_1.categoryOrSplitFilter)([...categorySet]));
            const rows = await this.prisma.expense.findMany({
                where: whereExpenses,
                select: {
                    amount: true,
                    date: true,
                    categoryId: true,
                    categorySplits: {
                        where: { isDeleted: false },
                        select: { categoryId: true, amount: true },
                    },
                },
            });
            spendingMap = new Map();
            const perDay = new Map();
            spentAmount = 0;
            for (const row of rows) {
                let rowTotal = 0;
                for (const part of (0, category_attribution_1.attributeToCategories)(row)) {
                    if (!part.categoryId || !categorySet.has(part.categoryId))
                        continue;
                    rowTotal += part.amount;
                    spendingMap.set(part.categoryId, (spendingMap.get(part.categoryId) ?? 0) + part.amount);
                }
                if (rowTotal === 0)
                    continue;
                spentAmount += rowTotal;
                const dayKey = row.date.toISOString().slice(0, 10);
                perDay.set(dayKey, (perDay.get(dayKey) ?? 0) + rowTotal);
            }
            dailyTotals = [...perDay.values()];
        }
        const refunds = await (0, refund_netting_1.loadRefundsInRange)(this.prisma, accountId, { gte: periodStart, lte: periodEnd }, budget.currencyCode);
        if (refunds.length > 0) {
            const scope = categoryIds ? (0, category_tree_1.expandAllocatedCategoryIds)(categoryIds, tree) : undefined;
            spentAmount = (0, refund_netting_1.netOfRefunds)(spentAmount, (0, refund_netting_1.sumRefunds)(refunds, scope));
            if (spendingMap && scope) {
                for (const refund of refunds) {
                    for (const part of (0, refund_netting_1.attributeRefund)(refund)) {
                        if (part.categoryId && scope.has(part.categoryId) && spendingMap.has(part.categoryId)) {
                            spendingMap.set(part.categoryId, Math.max(0, (spendingMap.get(part.categoryId) ?? 0) - part.amount));
                        }
                    }
                }
            }
        }
        const budgetAmount = Number(budget.amount);
        const remaining = Math.max(0, budgetAmount - spentAmount);
        const overBy = Math.max(0, spentAmount - budgetAmount);
        const percentageUsed = budgetAmount > 0 ? (spentAmount / budgetAmount) * 100 : 0;
        const isOverBudget = spentAmount > budgetAmount;
        const msPerDay = 24 * 60 * 60 * 1000;
        const daysElapsed = Math.max(1, Math.ceil((now.getTime() - periodStart.getTime()) / msPerDay));
        const totalDaysInPeriod = Math.max(1, Math.ceil((periodEnd.getTime() - periodStart.getTime()) / msPerDay));
        const daysRemaining = Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / msPerDay));
        const estimate = (0, budget_projection_1.projectBudgetSpend)({
            spent: spentAmount,
            dailyTotals,
            daysElapsed,
            totalDays: totalDaysInPeriod,
        });
        const projectedTotal = estimate.projectedTotal ?? spentAmount;
        const dailyBurnRate = estimate.dailyRate ?? 0;
        let estimatedExhaustionDate;
        if (dailyBurnRate > 0 && !isOverBudget) {
            const daysUntilExhaustion = remaining / dailyBurnRate;
            const exhaustionDate = new Date(now.getTime() + daysUntilExhaustion * msPerDay);
            if (exhaustionDate <= periodEnd) {
                estimatedExhaustionDate = exhaustionDate.toISOString();
            }
        }
        let categoryBreakdown;
        if (hasMultiCategory) {
            const spending = spendingMap ?? new Map();
            const rollUp = (0, category_tree_1.rollUpAllocationSpend)(spending, allocations.map((a) => a.categoryId), tree);
            const treeById = new Map(tree.map((c) => [c.id, c]));
            categoryBreakdown = allocations.map((alloc) => {
                const line = rollUp.get(alloc.categoryId);
                const catSpent = line?.spent ?? 0;
                const catAllocated = Number(alloc.amount);
                return {
                    categoryId: alloc.categoryId,
                    categoryName: alloc.category?.name || 'Unknown',
                    categoryColor: alloc.category?.color,
                    allocated: catAllocated,
                    spent: catSpent,
                    remaining: Math.max(0, catAllocated - catSpent),
                    percentageUsed: catAllocated > 0 ? (catSpent / catAllocated) * 100 : 0,
                    isOverBudget: catSpent > catAllocated,
                    ownSpent: line?.ownSpent ?? 0,
                    subcategories: (line?.children ?? []).map((c) => ({
                        categoryId: c.categoryId,
                        categoryName: treeById.get(c.categoryId)?.name ?? 'Unknown',
                        categoryColor: treeById.get(c.categoryId)?.color ?? undefined,
                        spent: c.spent,
                    })),
                };
            });
        }
        return {
            budget,
            periodStart,
            periodEnd,
            spent: spentAmount,
            remaining,
            overBy,
            percentageUsed,
            isOverBudget,
            daysRemaining,
            projectedTotal,
            dailyBurnRate,
            estimatedExhaustionDate,
            categoryBreakdown,
        };
    }
};
exports.BudgetsService = BudgetsService;
exports.BudgetsService = BudgetsService = BudgetsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        gamification_service_1.GamificationService,
        cache_service_1.CacheService])
], BudgetsService);
//# sourceMappingURL=budgets.service.js.map