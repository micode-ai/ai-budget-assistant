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
var InsightsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InsightsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const budgets_service_1 = require("../budgets/budgets.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const category_attribution_1 = require("../../common/utils/category-attribution");
const fx_1 = require("../../common/utils/fx");
let InsightsService = InsightsService_1 = class InsightsService {
    constructor(prisma, budgetsService, exchangeRateService) {
        this.prisma = prisma;
        this.budgetsService = budgetsService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(InsightsService_1.name);
    }
    async isFullEncryption(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        return (account?.encryptionTier ?? 0) >= 2;
    }
    async getInsights(accountId, baseCurrency = 'USD') {
        if (await this.isFullEncryption(accountId)) {
            return {
                encryptionRestricted: true,
                anomalies: [],
                predictions: [],
            };
        }
        const [anomalies, predictions] = await Promise.all([
            this.detectSpendingAnomalies(accountId, baseCurrency),
            this.getBudgetPredictions(accountId),
        ]);
        return { anomalies, predictions };
    }
    async detectSpendingAnomalies(accountId, baseCurrency = 'USD', now = new Date()) {
        const TRAILING_MONTHS = 3;
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        const elapsedDays = now.getDate();
        const windows = Array.from({ length: TRAILING_MONTHS }, (_, idx) => {
            const i = idx + 1;
            const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
            const sameDays = new Date(start.getFullYear(), start.getMonth(), 1 + elapsedDays);
            return { start, end: sameDays < nextMonth ? sameDays : nextMonth };
        });
        const spendWhere = {
            accountId,
            isDeleted: false,
            isPlanned: false,
            ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
        };
        const include = {
            category: true,
            categorySplits: { where: { isDeleted: false }, include: { category: true } },
        };
        const [currentExpenses, previousExpenses, rates] = await Promise.all([
            this.prisma.expense.findMany({
                where: { ...spendWhere, date: { gte: currentMonthStart, lte: endOfToday } },
                include,
            }),
            this.prisma.expense.findMany({
                where: { ...spendWhere, date: { gte: windows[TRAILING_MONTHS - 1].start, lt: currentMonthStart } },
                include,
            }),
            (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency),
        ]);
        const addAttributed = (expense, onShare) => {
            const currency = expense.currencyCode || baseCurrency;
            for (const share of (0, category_attribution_1.attributeToCategories)(expense)) {
                const converted = (0, fx_1.convertAmount)(share.amount, currency, baseCurrency, rates);
                if (converted === null)
                    continue;
                onShare(share.categoryId || 'uncategorized', share.categoryName, converted);
            }
        };
        const currentByCategory = new Map();
        for (const expense of currentExpenses) {
            addAttributed(expense, (categoryId, name, amount) => {
                const current = currentByCategory.get(categoryId) || { amount: 0, name };
                current.amount += amount;
                currentByCategory.set(categoryId, current);
            });
        }
        const previousByCategory = new Map();
        const monthsWithData = new Set();
        for (const expense of previousExpenses) {
            const windowIdx = windows.findIndex((w) => expense.date >= w.start && expense.date < w.end);
            if (windowIdx === -1)
                continue;
            monthsWithData.add(windowIdx);
            addAttributed(expense, (categoryId, _name, amount) => {
                previousByCategory.set(categoryId, (previousByCategory.get(categoryId) || 0) + amount);
            });
        }
        const anomalies = [];
        const monthCount = monthsWithData.size;
        if (monthCount === 0)
            return anomalies;
        for (const [categoryId, currentData] of currentByCategory) {
            const previousTotal = previousByCategory.get(categoryId);
            if (!previousTotal)
                continue;
            const averageAmount = Math.round((previousTotal / monthCount) * 100) / 100;
            if (averageAmount <= 0)
                continue;
            const percentageChange = ((currentData.amount - averageAmount) / averageAmount) * 100;
            if (percentageChange >= 30) {
                anomalies.push({
                    categoryId,
                    categoryName: currentData.name,
                    currentAmount: Math.round(currentData.amount * 100) / 100,
                    averageAmount,
                    percentageChange: Math.round(percentageChange),
                    period: `${currentMonthStart.getFullYear()}-${String(currentMonthStart.getMonth() + 1).padStart(2, '0')}`,
                });
            }
        }
        return anomalies.sort((a, b) => b.percentageChange - a.percentageChange);
    }
    async getBudgetPredictions(accountId) {
        const budgets = await this.prisma.budget.findMany({
            where: { accountId, isActive: true, isDeleted: false },
        });
        const predictions = [];
        const anchorDay = await this.budgetsService.getAccountAnchorDay(accountId);
        for (const budget of budgets) {
            try {
                const progress = await this.budgetsService.getProgress(accountId, budget.id, anchorDay);
                predictions.push({
                    budgetId: budget.id,
                    budgetName: budget.name,
                    estimatedExhaustionDate: progress.estimatedExhaustionDate,
                    dailyBurnRate: progress.dailyBurnRate,
                    daysRemaining: progress.daysRemaining,
                    projectedTotal: progress.projectedTotal,
                    currencyCode: budget.currencyCode,
                });
            }
            catch (error) {
                this.logger.warn(`Failed to get progress for budget ${budget.id}: ${error}`);
            }
        }
        return predictions;
    }
};
exports.InsightsService = InsightsService;
exports.InsightsService = InsightsService = InsightsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        budgets_service_1.BudgetsService,
        exchange_rate_service_1.ExchangeRateService])
], InsightsService);
//# sourceMappingURL=insights.service.js.map