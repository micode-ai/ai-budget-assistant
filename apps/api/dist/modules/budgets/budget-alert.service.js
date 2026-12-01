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
var BudgetAlertService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BudgetAlertService = void 0;
const common_1 = require("@nestjs/common");
const merchant_caps_service_1 = require("../merchant-caps/merchant-caps.service");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const budget_period_util_1 = require("./budget-period.util");
const expense_filters_1 = require("../../common/utils/expense-filters");
const category_attribution_1 = require("../../common/utils/category-attribution");
const category_tree_1 = require("../../common/utils/category-tree");
const budget_category_tree_util_1 = require("./budget-category-tree.util");
const THRESHOLDS = [50, 80, 100];
let BudgetAlertService = BudgetAlertService_1 = class BudgetAlertService {
    constructor(prisma, notifications, merchantCaps) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.merchantCaps = merchantCaps;
        this.logger = new common_1.Logger(BudgetAlertService_1.name);
    }
    async checkBudgetsForAccount(accountId, expenseCurrencyCode) {
        await this.merchantCaps?.checkAccount(accountId, expenseCurrencyCode);
        try {
            const budgets = await this.prisma.budget.findMany({
                where: {
                    accountId,
                    isActive: true,
                    isDeleted: false,
                    currencyCode: expenseCurrencyCode,
                },
                include: {
                    categoryAllocations: { where: { isDeleted: false }, include: { category: true } },
                    account: { select: { monthAnchorDay: true } },
                },
            });
            for (const budget of budgets) {
                await this.checkBudgetThresholds(accountId, budget);
            }
        }
        catch (error) {
            this.logger.error(`Budget alert check failed: ${error}`);
        }
    }
    async checkBudgetThresholds(accountId, budget) {
        const { periodStart, periodEnd } = (0, budget_period_util_1.computeBudgetPeriod)(budget, undefined, budget.account?.monthAnchorDay ?? null);
        const allocations = (budget.categoryAllocations || []).filter((a) => !a.isDeleted);
        const categoryIds = allocations.length > 0 ? allocations.map((a) => a.categoryId) : null;
        let spent;
        let categorySpentMap;
        let tree = [];
        if (!categoryIds) {
            const whereExpenses = {
                accountId,
                isDeleted: false,
                isPlanned: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                currencyCode: budget.currencyCode,
                date: { gte: periodStart, lte: periodEnd },
            };
            const result = await this.prisma.expense.aggregate({
                where: whereExpenses,
                _sum: { amount: true },
            });
            spent = Number(result._sum?.amount || 0);
        }
        else {
            tree = await (0, budget_category_tree_util_1.loadExpenseCategoryTree)(this.prisma, accountId);
            categorySpentMap = await this.computeCategorySpend(accountId, budget, periodStart, periodEnd, [...(0, category_tree_1.expandAllocatedCategoryIds)(categoryIds, tree)]);
            spent = 0;
            for (const amount of categorySpentMap.values())
                spent += amount;
        }
        const budgetAmount = Number(budget.amount);
        if (budgetAmount <= 0)
            return;
        const percentUsed = (spent / budgetAmount) * 100;
        for (const threshold of THRESHOLDS) {
            if (percentUsed >= threshold) {
                const existingAlert = await this.prisma.budgetAlert.findFirst({
                    where: { budgetId: budget.id, categoryId: null, thresholdPercentage: threshold, periodStart },
                });
                if (existingAlert) {
                    continue;
                }
                const insertResult = await this.prisma.budgetAlert.createMany({
                    data: [{
                            budgetId: budget.id,
                            userId: budget.userId,
                            thresholdPercentage: threshold,
                            currentSpent: spent,
                            periodStart,
                            triggeredAt: new Date(),
                            notificationSent: false,
                        }],
                    skipDuplicates: true,
                });
                if (insertResult.count > 0) {
                    const alert = await this.prisma.budgetAlert.findFirst({
                        where: { budgetId: budget.id, categoryId: null, thresholdPercentage: threshold, periodStart },
                        orderBy: { triggeredAt: 'desc' },
                    });
                    if (alert && !alert.notificationSent) {
                        await this.prisma.budgetAlert.update({
                            where: { id: alert.id },
                            data: { notificationSent: true },
                        });
                        const budgetParams = {
                            budgetName: budget.name,
                            threshold,
                            currencyCode: budget.currencyCode,
                            spent: spent.toFixed(2),
                            total: budgetAmount.toFixed(2),
                        };
                        const sentOk = await this.notifications.sendToUser(budget.userId, threshold >= 100
                            ? (lang) => ni18n.budgetExceededTitle(lang, budgetParams)
                            : (lang) => ni18n.budgetThresholdTitle(lang, budgetParams), threshold >= 100
                            ? (lang) => ni18n.budgetExceededBody(lang, budgetParams)
                            : (lang) => ni18n.budgetThresholdBody(lang, budgetParams), {
                            budgetId: budget.id,
                            alertId: alert.id,
                            thresholdPercentage: threshold,
                        }, 'budget_alert');
                        if (!sentOk) {
                            await this.prisma.budgetAlert.update({
                                where: { id: alert.id },
                                data: { notificationSent: false },
                            });
                        }
                    }
                }
            }
        }
        await this.checkCategoryThresholds(accountId, budget, periodStart, periodEnd, categorySpentMap, tree);
    }
    async computeCategorySpend(accountId, budget, periodStart, periodEnd, categoryIds) {
        const categorySet = new Set(categoryIds);
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId,
                date: { gte: periodStart, lte: periodEnd },
                isDeleted: false,
                isPlanned: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                currencyCode: budget.currencyCode,
                ...(0, expense_filters_1.categoryOrSplitFilter)(categoryIds),
            },
            select: {
                amount: true,
                categoryId: true,
                categorySplits: {
                    where: { isDeleted: false },
                    select: { categoryId: true, amount: true },
                },
            },
        });
        const spentMap = new Map();
        for (const row of rows) {
            for (const part of (0, category_attribution_1.attributeToCategories)(row)) {
                if (!part.categoryId || !categorySet.has(part.categoryId))
                    continue;
                spentMap.set(part.categoryId, (spentMap.get(part.categoryId) ?? 0) + part.amount);
            }
        }
        return spentMap;
    }
    async checkCategoryThresholds(accountId, budget, periodStart, periodEnd, precomputedSpentMap, precomputedTree) {
        const allocations = (budget.categoryAllocations || []).filter((a) => !a.isDeleted);
        if (allocations.length === 0)
            return;
        const allocationCategoryIds = allocations.map((a) => a.categoryId);
        const tree = precomputedTree ?? (await (0, budget_category_tree_util_1.loadExpenseCategoryTree)(this.prisma, accountId));
        const spentMap = precomputedSpentMap ??
            (await this.computeCategorySpend(accountId, budget, periodStart, periodEnd, [...(0, category_tree_1.expandAllocatedCategoryIds)(allocationCategoryIds, tree)]));
        const rollUp = (0, category_tree_1.rollUpAllocationSpend)(spentMap, allocationCategoryIds, tree);
        for (const allocation of allocations) {
            const categoryId = allocation.categoryId;
            const categoryName = allocation.category?.name ?? categoryId;
            const allocated = Number(allocation.amount);
            if (allocated <= 0)
                continue;
            const spent = rollUp.get(categoryId)?.spent ?? 0;
            const percentUsed = (spent / allocated) * 100;
            for (const threshold of THRESHOLDS) {
                if (percentUsed < threshold)
                    continue;
                const existingAlert = await this.prisma.budgetAlert.findFirst({
                    where: { budgetId: budget.id, categoryId, thresholdPercentage: threshold, periodStart },
                });
                if (existingAlert)
                    continue;
                const insertResult = await this.prisma.budgetAlert.createMany({
                    data: [{
                            budgetId: budget.id,
                            categoryId,
                            userId: budget.userId,
                            thresholdPercentage: threshold,
                            currentSpent: spent,
                            periodStart,
                            triggeredAt: new Date(),
                            notificationSent: false,
                        }],
                    skipDuplicates: true,
                });
                if (insertResult.count > 0) {
                    const alert = await this.prisma.budgetAlert.findFirst({
                        where: { budgetId: budget.id, categoryId, thresholdPercentage: threshold, periodStart },
                        orderBy: { triggeredAt: 'desc' },
                    });
                    if (alert && !alert.notificationSent) {
                        await this.prisma.budgetAlert.update({
                            where: { id: alert.id },
                            data: { notificationSent: true },
                        });
                        const categoryParams = {
                            budgetName: budget.name,
                            categoryName,
                            threshold,
                        };
                        const sentOk = await this.notifications.sendToUser(budget.userId, threshold >= 100
                            ? (lang) => ni18n.budgetCategoryExceededTitle(lang, categoryParams)
                            : (lang) => ni18n.budgetCategoryThresholdTitle(lang, categoryParams), threshold >= 100
                            ? (lang) => ni18n.budgetCategoryExceededBody(lang, categoryParams)
                            : (lang) => ni18n.budgetCategoryThresholdBody(lang, categoryParams), {
                            budgetId: budget.id,
                            alertId: alert.id,
                            thresholdPercentage: threshold,
                            categoryId,
                            categoryName,
                        }, 'budget_alert');
                        if (!sentOk) {
                            await this.prisma.budgetAlert.update({
                                where: { id: alert.id },
                                data: { notificationSent: false },
                            });
                        }
                    }
                }
            }
        }
    }
};
exports.BudgetAlertService = BudgetAlertService;
exports.BudgetAlertService = BudgetAlertService = BudgetAlertService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        merchant_caps_service_1.MerchantCapsService])
], BudgetAlertService);
//# sourceMappingURL=budget-alert.service.js.map