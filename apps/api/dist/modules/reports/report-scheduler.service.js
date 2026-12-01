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
var ReportSchedulerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportSchedulerService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const monthly_digest_period_util_1 = require("./monthly-digest-period.util");
let ReportSchedulerService = ReportSchedulerService_1 = class ReportSchedulerService {
    constructor(prisma, mailService, exchangeRateService) {
        this.prisma = prisma;
        this.mailService = mailService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(ReportSchedulerService_1.name);
    }
    convertAmount(amount, fromCurrency, targetCurrency, rates) {
        if (fromCurrency === targetCurrency || amount === 0)
            return amount;
        const rate = rates[fromCurrency];
        if (!rate || rate === 0) {
            this.logger.warn(`No exchange rate for ${fromCurrency} → ${targetCurrency}, using raw amount`);
            return amount;
        }
        return amount / rate;
    }
    async sumWithConversion(groups, targetCurrency, rates) {
        let total = 0;
        for (const group of groups) {
            const raw = Number(group._sum.amount || 0);
            total += this.convertAmount(raw, group.currencyCode, targetCurrency, rates);
        }
        return total;
    }
    async processWeeklyEmails() {
        const today = new Date().getDay();
        const users = await this.prisma.user.findMany({
            where: {
                weeklyEmailEnabled: true,
                weeklyEmailDay: today,
                isActive: true,
            },
            include: {
                subscription: true,
                accountMembers: {
                    include: {
                        account: { select: { id: true, name: true, currencyCode: true, encryptionTier: true, monthAnchorDay: true } },
                    },
                },
            },
        });
        this.logger.log(`Processing weekly emails for ${users.length} users`);
        for (const user of users) {
            if (user.subscription?.tier !== 'business')
                continue;
            await this.sendWeeklyEmailsForUser(user);
        }
    }
    async processWeeklyEmailsForUser(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: {
                subscription: true,
                accountMembers: {
                    include: {
                        account: { select: { id: true, name: true, currencyCode: true, encryptionTier: true, monthAnchorDay: true } },
                    },
                },
            },
        });
        if (!user || !user.weeklyEmailEnabled) {
            this.logger.warn(`trigger-weekly: user ${userId} not found or weekly email disabled`);
            return;
        }
        if (user.subscription?.tier !== 'business') {
            this.logger.warn(`trigger-weekly: user ${userId} is not on business tier`);
            return;
        }
        await this.sendWeeklyEmailsForUser(user);
    }
    async sendWeeklyEmailsForUser(user) {
        for (const membership of user.accountMembers) {
            const account = membership.account;
            if (account.encryptionTier >= 2)
                continue;
            try {
                const now = new Date();
                const weekStart = new Date(now);
                weekStart.setDate(now.getDate() - 7);
                let rates = {};
                try {
                    const rateData = await this.exchangeRateService.getRates(account.currencyCode);
                    rates = rateData.rates;
                }
                catch {
                    this.logger.warn(`Could not fetch exchange rates for ${account.currencyCode}, sums may be inaccurate`);
                }
                const [expenseGroups, incomeGroups] = await Promise.all([
                    this.prisma.expense.groupBy({
                        by: ['currencyCode'],
                        where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: weekStart, lte: now } },
                        _sum: { amount: true },
                    }),
                    this.prisma.income.groupBy({
                        by: ['currencyCode'],
                        where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: weekStart, lte: now } },
                        _sum: { amount: true },
                    }),
                ]);
                const totalExpenses = await this.sumWithConversion(expenseGroups, account.currencyCode, rates);
                const totalIncome = await this.sumWithConversion(incomeGroups, account.currencyCode, rates);
                const savingsRate = totalIncome > 0 ? Math.max(-100, ((totalIncome - totalExpenses) / totalIncome) * 100) : (totalExpenses > 0 ? -100 : 0);
                const categoryBreakdownRaw = await this.prisma.expense.groupBy({
                    by: ['categoryId', 'currencyCode'],
                    where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: weekStart, lte: now } },
                    _sum: { amount: true },
                });
                const categoryTotals = new Map();
                for (const row of categoryBreakdownRaw) {
                    const catId = row.categoryId || '';
                    const raw = Number(row._sum.amount || 0);
                    const converted = this.convertAmount(raw, row.currencyCode, account.currencyCode, rates);
                    categoryTotals.set(catId, (categoryTotals.get(catId) || 0) + converted);
                }
                const sortedCategories = [...categoryTotals.entries()]
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5);
                const categoryIds = sortedCategories.map(([id]) => id).filter(Boolean);
                const categoryNames = await this.prisma.category.findMany({
                    where: { id: { in: categoryIds } },
                    select: { id: true, name: true },
                });
                const nameMap = new Map(categoryNames.map(c => [c.id, c.name]));
                const topCategories = sortedCategories.map(([catId, amount]) => ({
                    name: nameMap.get(catId) || 'Uncategorized',
                    amount,
                    percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
                }));
                const periodLabel = `${weekStart.toISOString().split('T')[0]} — ${now.toISOString().split('T')[0]}`;
                await this.mailService.sendWeeklyReport({
                    to: user.email,
                    userName: user.name,
                    accountName: account.name,
                    periodLabel,
                    totalIncome,
                    totalExpenses,
                    savingsRate: Math.round(savingsRate * 10) / 10,
                    topCategories,
                    currencyCode: account.currencyCode,
                });
            }
            catch (error) {
                this.logger.error(`Weekly email failed for user ${user.id}, account ${account.id}: ${error}`);
            }
        }
    }
    async processMonthlyDigests(now = new Date()) {
        const users = await this.prisma.user.findMany({
            where: {
                monthlyDigestEnabled: true,
                isActive: true,
            },
            include: {
                subscription: true,
                accountMembers: {
                    include: {
                        account: { select: { id: true, name: true, currencyCode: true, encryptionTier: true, monthAnchorDay: true } },
                    },
                },
            },
        });
        this.logger.log(`Processing monthly digests for ${users.length} users`);
        const TIER_HIERARCHY = { free: 0, pro: 1, business: 2 };
        for (const user of users) {
            const tier = user.subscription?.tier || 'free';
            if (TIER_HIERARCHY[tier] < TIER_HIERARCHY['pro'])
                continue;
            for (const membership of user.accountMembers) {
                const account = membership.account;
                if (account.encryptionTier >= 2)
                    continue;
                const periods = (0, monthly_digest_period_util_1.digestPeriodsEndingYesterday)(now, account.monthAnchorDay ?? null);
                if (!periods)
                    continue;
                try {
                    const prevMonth = periods.start;
                    const prevMonthEnd = periods.end;
                    const twoMonthsAgo = periods.prevStart;
                    const twoMonthsAgoEnd = periods.prevEnd;
                    let rates = {};
                    try {
                        const rateData = await this.exchangeRateService.getRates(account.currencyCode);
                        rates = rateData.rates;
                    }
                    catch {
                        this.logger.warn(`Could not fetch exchange rates for ${account.currencyCode}, sums may be inaccurate`);
                    }
                    const [expGroups, incGroups, prevExpGroups, prevIncGroups] = await Promise.all([
                        this.prisma.expense.groupBy({
                            by: ['currencyCode'],
                            where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: prevMonth, lte: prevMonthEnd } },
                            _sum: { amount: true },
                        }),
                        this.prisma.income.groupBy({
                            by: ['currencyCode'],
                            where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: prevMonth, lte: prevMonthEnd } },
                            _sum: { amount: true },
                        }),
                        this.prisma.expense.groupBy({
                            by: ['currencyCode'],
                            where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: twoMonthsAgo, lte: twoMonthsAgoEnd } },
                            _sum: { amount: true },
                        }),
                        this.prisma.income.groupBy({
                            by: ['currencyCode'],
                            where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: twoMonthsAgo, lte: twoMonthsAgoEnd } },
                            _sum: { amount: true },
                        }),
                    ]);
                    const totalExpenses = await this.sumWithConversion(expGroups, account.currencyCode, rates);
                    const totalIncome = await this.sumWithConversion(incGroups, account.currencyCode, rates);
                    const prevTotalExpenses = await this.sumWithConversion(prevExpGroups, account.currencyCode, rates);
                    const prevTotalIncome = await this.sumWithConversion(prevIncGroups, account.currencyCode, rates);
                    const savingsRate = totalIncome > 0 ? Math.max(-100, ((totalIncome - totalExpenses) / totalIncome) * 100) : (totalIncome === 0 && totalExpenses > 0 ? -100 : 0);
                    const incomeChange = prevTotalIncome > 0 ? ((totalIncome - prevTotalIncome) / prevTotalIncome) * 100 : 0;
                    const expenseChange = prevTotalExpenses > 0 ? ((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100 : 0;
                    const categoryBreakdownRaw = await this.prisma.expense.groupBy({
                        by: ['categoryId', 'currencyCode'],
                        where: { accountId: account.id, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: prevMonth, lte: prevMonthEnd } },
                        _sum: { amount: true },
                    });
                    const categoryTotals = new Map();
                    for (const row of categoryBreakdownRaw) {
                        const catId = row.categoryId || '';
                        const raw = Number(row._sum.amount || 0);
                        const converted = this.convertAmount(raw, row.currencyCode, account.currencyCode, rates);
                        categoryTotals.set(catId, (categoryTotals.get(catId) || 0) + converted);
                    }
                    const sortedCategories = [...categoryTotals.entries()]
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 5);
                    const categoryIds = sortedCategories.map(([id]) => id).filter(Boolean);
                    const categoryNames = await this.prisma.category.findMany({
                        where: { id: { in: categoryIds } },
                        select: { id: true, name: true },
                    });
                    const nameMap = new Map(categoryNames.map(c => [c.id, c.name]));
                    const topCategories = sortedCategories.map(([catId, amount]) => ({
                        name: nameMap.get(catId) || 'Uncategorized',
                        amount,
                        percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
                    }));
                    const monthLabel = periods.label;
                    await this.mailService.sendMonthlyDigest({
                        to: user.email,
                        userName: user.name,
                        accountName: account.name,
                        periodLabel: monthLabel,
                        totalIncome,
                        totalExpenses,
                        savingsRate: Math.round(savingsRate * 10) / 10,
                        topCategories,
                        incomeChange: Math.round(incomeChange * 10) / 10,
                        expenseChange: Math.round(expenseChange * 10) / 10,
                        currencyCode: account.currencyCode,
                    });
                }
                catch (error) {
                    this.logger.error(`Monthly digest failed for user ${user.id}, account ${account.id}: ${error}`);
                }
            }
        }
    }
    async cleanupExpiredReports() {
        const result = await this.prisma.generatedReport.deleteMany({
            where: { expiresAt: { lt: new Date() } },
        });
        if (result.count > 0) {
            this.logger.log(`Cleaned up ${result.count} expired reports`);
        }
    }
};
exports.ReportSchedulerService = ReportSchedulerService;
__decorate([
    (0, schedule_1.Cron)('0 8 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportSchedulerService.prototype, "processWeeklyEmails", null);
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], ReportSchedulerService.prototype, "processMonthlyDigests", null);
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportSchedulerService.prototype, "cleanupExpiredReports", null);
exports.ReportSchedulerService = ReportSchedulerService = ReportSchedulerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService,
        exchange_rate_service_1.ExchangeRateService])
], ReportSchedulerService);
//# sourceMappingURL=report-scheduler.service.js.map