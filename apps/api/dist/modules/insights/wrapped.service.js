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
var WrappedService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WrappedService = void 0;
exports.wrappedCacheKey = wrappedCacheKey;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const cache_service_1 = require("../../common/cache/cache.service");
const price_history_service_1 = require("../price-history/price-history.service");
const streak_service_1 = require("../gamification/streak.service");
const fx_1 = require("../../common/utils/fx");
const expense_filters_1 = require("../../common/utils/expense-filters");
const financial_month_1 = require("../../common/utils/financial-month");
const wrapped_util_1 = require("./wrapped.util");
const wrapped_monthly_util_1 = require("./wrapped-monthly.util");
const CACHE_TTL_SEC = 3600;
function wrappedCacheKey(accountId, baseCurrency, year, month, anchorDay = null) {
    const period = month
        ? `${year}-${String(month).padStart(2, '0')}${anchorDay ? `@${anchorDay}` : ''}`
        : String(year);
    return `wrapped:${accountId}:${baseCurrency}:${period}`;
}
function localDateKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let WrappedService = WrappedService_1 = class WrappedService {
    constructor(prisma, exchangeRateService, cacheService, priceHistoryService, streakService) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
        this.cacheService = cacheService;
        this.priceHistoryService = priceHistoryService;
        this.streakService = streakService;
        this.logger = new common_1.Logger(WrappedService_1.name);
    }
    async getWrapped(accountId, userId, baseCurrency, year) {
        const key = wrappedCacheKey(accountId, baseCurrency, year);
        const cached = await this.cacheService.get(key);
        if (cached)
            return cached;
        const result = await this.compute(accountId, userId, baseCurrency, year);
        await this.cacheService.set(key, result, CACHE_TTL_SEC);
        return result;
    }
    async getMonthlyWrapped(accountId, userId, baseCurrency, year, month, anchorDay = null) {
        const key = wrappedCacheKey(accountId, baseCurrency, year, month, anchorDay);
        const cached = await this.cacheService.get(key);
        if (cached)
            return cached;
        const result = await this.computeMonthly(accountId, userId, baseCurrency, year, month, anchorDay);
        await this.cacheService.set(key, result, CACHE_TTL_SEC);
        return result;
    }
    async computeMonthly(accountId, userId, baseCurrency, year, month, anchorDay = null) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        if ((account?.encryptionTier ?? 0) >= 2) {
            return { ...this.emptyResponse(year, baseCurrency), month };
        }
        const inside = new Date(year, month - 1, anchorDay ? Math.min(anchorDay, new Date(year, month, 0).getDate()) : 15, 12);
        const { start: monthStart, end: rangeEnd } = (0, financial_month_1.financialMonth)(inside, anchorDay);
        const rangeStart = (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(monthStart, -1, anchorDay), anchorDay).start;
        const [expenses, incomes, rates] = await Promise.all([
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isPlanned: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: rangeStart, lte: rangeEnd },
                },
                select: {
                    amount: true,
                    currencyCode: true,
                    date: true,
                    merchant: true,
                    source: true,
                    categoryId: true,
                    category: { select: { name: true, color: true } },
                },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: rangeStart, lte: rangeEnd } },
                select: { amount: true, currencyCode: true, date: true },
            }),
            (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency),
        ]);
        const expenseRows = expenses.map((e) => ({
            amount: Number(e.amount),
            currencyCode: e.currencyCode || baseCurrency,
            inMonth: e.date >= monthStart,
            date: localDateKey(e.date),
            weekday: e.date.getDay(),
            merchant: e.merchant ?? null,
            source: e.source,
            categoryId: e.categoryId ?? null,
            categoryName: e.category?.name ?? null,
            categoryColor: e.category?.color ?? null,
        }));
        const incomeRows = incomes.map((i) => ({
            amount: Number(i.amount),
            currencyCode: i.currencyCode || baseCurrency,
            inMonth: i.date >= monthStart,
        }));
        let streakLongest = 0;
        let streakCurrent = 0;
        try {
            const streak = await this.streakService.getStreak(accountId, userId);
            streakLongest = streak?.longestStreak ?? 0;
            streakCurrent = streak?.currentStreak ?? 0;
        }
        catch (err) {
            this.logger.warn(`Monthly wrapped streak lookup failed for ${accountId}: ${err}`);
        }
        const deck = (0, wrapped_monthly_util_1.assembleMonthlyWrapped)({
            year,
            month,
            baseCurrency,
            generatedAt: new Date().toISOString(),
            expenses: expenseRows,
            incomes: incomeRows,
            rates,
            streakLongest,
            streakCurrent,
        });
        return anchorDay
            ? { ...deck, periodStart: localDateKey(monthStart), periodEnd: localDateKey(rangeEnd) }
            : deck;
    }
    emptyResponse(year, baseCurrency) {
        return {
            year,
            baseCurrency,
            generatedAt: new Date().toISOString(),
            hasEnoughData: false,
            fxApproximate: false,
            cards: [],
        };
    }
    async compute(accountId, userId, baseCurrency, year) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        if ((account?.encryptionTier ?? 0) >= 2) {
            return this.emptyResponse(year, baseCurrency);
        }
        const rangeStart = new Date(year - 1, 0, 1, 0, 0, 0, 0);
        const rangeEnd = new Date(year, 11, 31, 23, 59, 59, 999);
        const [expenses, incomes, rates] = await Promise.all([
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isPlanned: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: rangeStart, lte: rangeEnd },
                },
                select: {
                    amount: true,
                    currencyCode: true,
                    date: true,
                    merchant: true,
                    source: true,
                    categoryId: true,
                    category: { select: { name: true, color: true } },
                },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: rangeStart, lte: rangeEnd } },
                select: { amount: true, currencyCode: true, date: true },
            }),
            (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency),
        ]);
        const expenseRows = expenses.map((e) => ({
            amount: Number(e.amount),
            currencyCode: e.currencyCode || baseCurrency,
            year: e.date.getFullYear(),
            month: e.date.getMonth(),
            merchant: e.merchant ?? null,
            source: e.source,
            categoryId: e.categoryId ?? null,
            categoryName: e.category?.name ?? null,
            categoryColor: e.category?.color ?? null,
        }));
        const incomeRows = incomes.map((i) => ({
            amount: Number(i.amount),
            currencyCode: i.currencyCode || baseCurrency,
            year: i.date.getFullYear(),
        }));
        let inflationPct = null;
        const currentYear = new Date().getFullYear();
        if (year === currentYear || year === currentYear - 1) {
            try {
                const ph = await this.priceHistoryService.getPriceHistory(accountId, '12m');
                inflationPct = ph.inflationIndex ?? null;
            }
            catch (err) {
                this.logger.warn(`Wrapped inflation lookup failed for ${accountId}: ${err}`);
            }
        }
        let streakLongest = 0;
        let streakCurrent = 0;
        try {
            const streak = await this.streakService.getStreak(accountId, userId);
            streakLongest = streak?.longestStreak ?? 0;
            streakCurrent = streak?.currentStreak ?? 0;
        }
        catch (err) {
            this.logger.warn(`Wrapped streak lookup failed for ${accountId}: ${err}`);
        }
        return (0, wrapped_util_1.assembleWrapped)({
            year,
            baseCurrency,
            generatedAt: new Date().toISOString(),
            expenses: expenseRows,
            incomes: incomeRows,
            rates,
            inflationPct,
            streakLongest,
            streakCurrent,
        });
    }
};
exports.WrappedService = WrappedService;
exports.WrappedService = WrappedService = WrappedService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService,
        price_history_service_1.PriceHistoryService,
        streak_service_1.StreakService])
], WrappedService);
//# sourceMappingURL=wrapped.service.js.map