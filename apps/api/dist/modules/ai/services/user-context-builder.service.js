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
exports.UserContextBuilder = exports.ucKey = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const categories_service_1 = require("../../categories/categories.service");
const debts_service_1 = require("../../debts/debts.service");
const financial_month_1 = require("../../../common/utils/financial-month");
const UC_TTL_SEC = 60;
const ucKey = (accountId) => `uc:${accountId}`;
exports.ucKey = ucKey;
let UserContextBuilder = class UserContextBuilder {
    constructor(prisma, cache, categoriesService, debtsService) {
        this.prisma = prisma;
        this.cache = cache;
        this.categoriesService = categoriesService;
        this.debtsService = debtsService;
    }
    async build(userId, accountId) {
        if (accountId) {
            const cached = await this.cache.get((0, exports.ucKey)(accountId));
            if (cached)
                return cached;
        }
        const now = new Date();
        const anchorDay = accountId
            ? ((await this.prisma.account.findUnique({ where: { id: accountId }, select: { monthAnchorDay: true } }))
                ?.monthAnchorDay ?? null)
            : null;
        const startOfMonth = (0, financial_month_1.financialMonth)(now, anchorDay).start;
        const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const monthStart = anchorDay ? iso(startOfMonth) : undefined;
        const previousMonth = anchorDay ? (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(startOfMonth, -1, anchorDay), anchorDay) : null;
        const expenseWhere = accountId
            ? { accountId, date: { gte: startOfMonth }, isDeleted: false }
            : { userId, date: { gte: startOfMonth }, isDeleted: false };
        const expenses = await this.prisma.expense.findMany({
            where: expenseWhere,
            include: {
                category: true,
                categorySplits: { where: { isDeleted: false }, include: { category: true } },
                items: { where: { isDeleted: false } },
            },
            orderBy: { date: 'desc' },
            take: 50,
        });
        const budgetWhere = accountId
            ? { accountId, isActive: true, isDeleted: false }
            : { userId, isActive: true, isDeleted: false };
        const budgets = await this.prisma.budget.findMany({
            where: budgetWhere,
            include: { categoryAllocations: { where: { isDeleted: false }, select: { id: true } } },
        });
        const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const monthlyBudget = budgets
            .filter((b) => b.period === 'monthly')
            .reduce((sum, b) => sum + Number(b.amount), 0);
        const categoryTotals = new Map();
        for (const expense of expenses) {
            if (expense.categorySplits && expense.categorySplits.length > 0) {
                for (const split of expense.categorySplits) {
                    const catName = split.category?.name || 'Uncategorized';
                    categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + Number(split.amount));
                }
            }
            else {
                const categoryName = expense.category?.name || 'Uncategorized';
                categoryTotals.set(categoryName, (categoryTotals.get(categoryName) || 0) + Number(expense.amount));
            }
        }
        const topCategories = Array.from(categoryTotals.entries())
            .map(([name, amount]) => ({ name, amount }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 5);
        const recentExpenses = expenses.slice(0, 5).map((e) => {
            const category = e.categorySplits?.length > 0
                ? e.categorySplits.map((s) => s.category?.name).filter(Boolean).join(', ')
                : e.category?.name;
            const items = e.items?.map((i) => ({
                description: i.description,
                totalPrice: Number(i.totalPrice),
            }));
            return {
                description: e.description || 'Expense',
                amount: Number(e.amount),
                category,
                items: items?.length > 0 ? items : undefined,
            };
        });
        const itemMap = new Map();
        for (const expense of expenses) {
            if (!expense.items)
                continue;
            for (const item of expense.items) {
                if (!item.description)
                    continue;
                const key = item.description.toLowerCase().trim();
                const existing = itemMap.get(key) || { totalSpent: 0, count: 0 };
                itemMap.set(key, {
                    totalSpent: existing.totalSpent + Number(item.totalPrice),
                    count: existing.count + Number(item.quantity || 1),
                });
            }
        }
        const topItems = Array.from(itemMap.entries())
            .map(([description, data]) => ({ description, ...data }))
            .sort((a, b) => b.totalSpent - a.totalSpent)
            .slice(0, 10);
        const resolvedAccountId = accountId || expenses[0]?.accountId;
        let tags = [];
        let projects = [];
        let categoryNames = [];
        if (resolvedAccountId) {
            const accountTags = await this.prisma.tag.findMany({
                where: { accountId: resolvedAccountId, isDeleted: false },
                orderBy: { usageCount: 'desc' },
                take: 20,
            });
            tags = accountTags.map((t) => ({ name: t.name }));
            const accountProjects = await this.prisma.project.findMany({
                where: { accountId: resolvedAccountId, isDeleted: false, isArchived: false },
                include: {
                    projectExpenses: {
                        where: { isDeleted: false },
                        include: { expense: { select: { amount: true } } },
                    },
                },
            });
            projects = accountProjects.map((p) => ({
                name: p.name,
                spent: p.projectExpenses.reduce((sum, pe) => sum + Number(pe.expense.amount), 0),
            }));
            const allCategories = await this.categoriesService.findAll(resolvedAccountId);
            categoryNames = allCategories.map((c) => c.name);
        }
        const goalsWhere = accountId
            ? { accountId, status: 'active' }
            : { userId, status: 'active' };
        const goals = await this.prisma.savingsGoal.findMany({ where: goalsWhere });
        const savingsGoals = goals.map((g) => ({
            id: g.id,
            name: g.name,
            targetAmount: Number(g.targetAmount),
            currentAmount: Number(g.currentAmount),
            currencyCode: g.currencyCode,
            deadline: g.deadline.toISOString().split('T')[0],
            status: g.status,
        }));
        let activeDebts = [];
        if (accountId) {
            const debtSummary = await this.debtsService.getDebtSummary(accountId);
            activeDebts = [
                ...debtSummary.lent
                    .filter((d) => d.status !== 'paid')
                    .map((d) => ({ id: d.id, type: 'lent', contactName: d.contactName, remainingAmount: d.remainingAmount, currencyCode: d.currencyCode, status: d.status })),
                ...debtSummary.borrowed
                    .filter((d) => d.status !== 'paid')
                    .map((d) => ({ id: d.id, type: 'borrowed', contactName: d.contactName, remainingAmount: d.remainingAmount, currencyCode: d.currencyCode, status: d.status })),
            ];
        }
        let hasAnyTransactions = expenses.length > 0;
        if (!hasAnyTransactions) {
            const owner = accountId ? { accountId } : { userId };
            const [anyExpense, anyIncome] = await Promise.all([
                this.prisma.expense.findFirst({ where: { ...owner, isDeleted: false }, select: { id: true } }),
                this.prisma.income.findFirst({ where: { ...owner, isDeleted: false }, select: { id: true } }),
            ]);
            hasAnyTransactions = !!(anyExpense || anyIncome);
        }
        const context = {
            totalSpentThisMonth: totalSpent,
            monthlyBudget,
            ...(monthStart ? { monthStart } : {}),
            ...(previousMonth ? { previousMonthStart: iso(previousMonth.start), previousMonthEnd: iso(previousMonth.end) } : {}),
            topCategories,
            recentExpenses,
            tags,
            projects,
            topItems,
            savingsGoals,
            categoryNames,
            activeDebts,
            hasAnyTransactions,
        };
        if (accountId) {
            await this.cache.set((0, exports.ucKey)(accountId), context, UC_TTL_SEC);
        }
        return context;
    }
};
exports.UserContextBuilder = UserContextBuilder;
exports.UserContextBuilder = UserContextBuilder = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        categories_service_1.CategoriesService,
        debts_service_1.DebtsService])
], UserContextBuilder);
//# sourceMappingURL=user-context-builder.service.js.map