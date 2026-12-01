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
exports.CashFlowForecastService = exports.FORECAST_DAYS = void 0;
exports.cashFlowForecastCacheKey = cashFlowForecastCacheKey;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const wallet_service_1 = require("../wallet/wallet.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const fx_1 = require("../../common/utils/fx");
const cash_flow_forecast_util_1 = require("./cash-flow-forecast.util");
exports.FORECAST_DAYS = 30;
const LOOKBACK_DAYS = 90;
const MIN_HISTORY_DAYS = 14;
const CACHE_TTL_SEC = 300;
function cashFlowForecastCacheKey(accountId, baseCurrency) {
    return `cff:${accountId}:${baseCurrency}`;
}
let CashFlowForecastService = class CashFlowForecastService {
    constructor(prisma, walletService, exchangeRateService, cacheService) {
        this.prisma = prisma;
        this.walletService = walletService;
        this.exchangeRateService = exchangeRateService;
        this.cacheService = cacheService;
    }
    async getForecast(accountId, baseCurrency) {
        const key = cashFlowForecastCacheKey(accountId, baseCurrency);
        const cached = await this.cacheService.get(key);
        if (cached)
            return cached;
        const result = await this.compute(accountId, baseCurrency, new Date());
        await this.cacheService.set(key, result, CACHE_TTL_SEC);
        return result;
    }
    async compute(accountId, base, now) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        if ((account?.encryptionTier ?? 0) >= 2) {
            return { encryptionRestricted: true, baseCurrency: base };
        }
        const today = (0, cash_flow_forecast_util_1.startOfDay)(now);
        const until = new Date(today.getFullYear(), today.getMonth(), today.getDate() + exports.FORECAST_DAYS);
        const since = new Date(today.getFullYear(), today.getMonth(), today.getDate() - LOOKBACK_DAYS);
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, base);
        let fxApproximate = false;
        const toBase = (amount, currency) => {
            const v = (0, fx_1.convertAmount)(amount, currency, base, rates);
            if (currency !== base)
                fxApproximate = true;
            return v;
        };
        const [wallet, walletBalanceUnset, incomes, subs, recurring, recentSpend] = await Promise.all([
            this.walletService.getSummary(accountId),
            this.walletService.isBalanceUnset(accountId),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: since } },
                select: { amount: true, currencyCode: true, description: true, date: true, isDebt: true, isDebtRepayment: true },
                orderBy: { date: 'asc' },
            }),
            this.prisma.userSubscription.findMany({
                where: { accountId, isActive: true },
                select: { name: true, amount: true, currencyCode: true, billingCycle: true, nextRenewalDate: true, categoryId: true },
            }),
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    isRecurring: true,
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    recurringId: { not: null },
                    recurringPeriod: { not: null },
                },
                select: { recurringId: true, recurringPeriod: true, date: true, amount: true, currencyCode: true, description: true },
                orderBy: { date: 'desc' },
            }),
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isPlanned: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: since, lt: today },
                },
                select: {
                    amount: true,
                    currencyCode: true,
                    date: true,
                    description: true,
                    merchant: true,
                    categoryId: true,
                    recurringId: true,
                    userSubscriptionId: true,
                },
            }),
        ]);
        const [planned, borrowedDue, lentDue] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, isPlanned: true, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { lte: until } },
                select: { amount: true, currencyCode: true, date: true, description: true, merchant: true },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, isDebt: true, debtDueDate: { not: null, lte: until } },
                select: { id: true, amount: true, currencyCode: true, debtDueDate: true, debtContactName: true },
            }),
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isDebt: true,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    debtDueDate: { not: null, lte: until },
                },
                select: { id: true, amount: true, currencyCode: true, debtDueDate: true, debtContactName: true },
            }),
        ]);
        const lentRepaid = new Map();
        if (lentDue.length > 0) {
            const repayments = await this.prisma.income.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isDebtRepayment: true,
                    relatedDebtExpenseId: { in: lentDue.map((d) => d.id) },
                },
                select: { relatedDebtExpenseId: true, amount: true },
            });
            for (const r of repayments) {
                if (!r.relatedDebtExpenseId)
                    continue;
                lentRepaid.set(r.relatedDebtExpenseId, (lentRepaid.get(r.relatedDebtExpenseId) ?? 0) + Number(r.amount));
            }
        }
        const repaid = new Map();
        if (borrowedDue.length > 0) {
            const repayments = await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isDebtRepayment: true,
                    relatedDebtIncomeId: { in: borrowedDue.map((d) => d.id) },
                },
                select: { relatedDebtIncomeId: true, amount: true },
            });
            for (const r of repayments) {
                if (!r.relatedDebtIncomeId)
                    continue;
                repaid.set(r.relatedDebtIncomeId, (repaid.get(r.relatedDebtIncomeId) ?? 0) + Number(r.amount));
            }
        }
        let startBalance = 0;
        for (const b of wallet.balances) {
            const v = toBase(b.currentBalance, b.currencyCode);
            if (v === null)
                fxApproximate = true;
            else
                startBalance += v;
        }
        const events = [];
        const incomeSeries = (0, cash_flow_forecast_util_1.detectMonthlyIncomeSeries)(incomes);
        for (const series of incomeSeries) {
            const amount = toBase(series.amount, series.currencyCode);
            if (amount === null)
                continue;
            for (const date of (0, cash_flow_forecast_util_1.incomeOccurrences)(series, today, until)) {
                events.push({ date, kind: 'income', label: series.label, amount });
            }
        }
        for (const sub of subs) {
            const amount = toBase(Number(sub.amount), sub.currencyCode);
            if (amount === null)
                continue;
            for (const date of (0, cash_flow_forecast_util_1.subscriptionOccurrences)(new Date(sub.nextRenewalDate), sub.billingCycle, today, until)) {
                events.push({ date, kind: 'subscription', label: sub.name, amount: -amount });
            }
        }
        const seenSeries = new Set();
        for (const tpl of recurring) {
            if (!tpl.recurringId || seenSeries.has(tpl.recurringId))
                continue;
            seenSeries.add(tpl.recurringId);
            const amount = toBase(Number(tpl.amount), tpl.currencyCode);
            if (amount === null)
                continue;
            for (const date of (0, cash_flow_forecast_util_1.recurringOccurrences)(new Date(tpl.date), tpl.recurringPeriod, today, until)) {
                events.push({ date, kind: 'recurring', label: tpl.description ?? '', amount: -amount });
            }
        }
        const onOrAfterToday = (d) => (d < today ? today : d);
        for (const p of planned) {
            const amount = toBase(Number(p.amount), p.currencyCode);
            if (amount === null)
                continue;
            events.push({
                date: onOrAfterToday(new Date(p.date)),
                kind: 'planned',
                label: p.description || p.merchant || '',
                amount: -amount,
            });
        }
        for (const debt of borrowedDue) {
            const remaining = Number(debt.amount) - (repaid.get(debt.id) ?? 0);
            if (remaining <= 0 || !debt.debtDueDate)
                continue;
            const amount = toBase(remaining, debt.currencyCode);
            if (amount === null)
                continue;
            events.push({
                date: onOrAfterToday(new Date(debt.debtDueDate)),
                kind: 'debt',
                label: debt.debtContactName ?? '',
                amount: -amount,
            });
        }
        const expectedInflows = [];
        for (const debt of lentDue) {
            const remaining = Number(debt.amount) - (lentRepaid.get(debt.id) ?? 0);
            if (remaining <= 0 || !debt.debtDueDate)
                continue;
            const amount = toBase(remaining, debt.currencyCode);
            if (amount === null)
                continue;
            expectedInflows.push({
                date: onOrAfterToday(new Date(debt.debtDueDate)),
                kind: 'owed',
                label: debt.debtContactName ?? '',
                amount,
            });
        }
        expectedInflows.sort((a, b) => a.date.getTime() - b.date.getTime());
        let historyDays = 0;
        let typicalDailySpend = 0;
        if (recentSpend.length > 0) {
            const first = recentSpend.reduce((m, e) => (e.date < m ? e.date : m), recentSpend[0].date);
            historyDays = Math.round((today.getTime() - (0, cash_flow_forecast_util_1.startOfDay)(first).getTime()) / 86_400_000);
            if (historyDays >= MIN_HISTORY_DAYS) {
                let total = 0;
                for (const e of recentSpend) {
                    if (e.recurringId || e.userSubscriptionId || (0, cash_flow_forecast_util_1.paysSubscription)(e, subs))
                        continue;
                    const v = toBase(Number(e.amount), e.currencyCode);
                    if (v !== null)
                        total += v;
                }
                typicalDailySpend = Math.round((total / historyDays) * 100) / 100;
            }
        }
        let irregularDailyIncome = 0;
        if (historyDays >= MIN_HISTORY_DAYS) {
            let total = 0;
            for (const inc of (0, cash_flow_forecast_util_1.irregularIncomeRows)(incomes, incomeSeries)) {
                if (inc.isDebt || inc.isDebtRepayment || (0, cash_flow_forecast_util_1.startOfDay)(new Date(inc.date)) >= today)
                    continue;
                const v = toBase(Number(inc.amount), inc.currencyCode);
                if (v !== null)
                    total += v;
            }
            irregularDailyIncome = Math.round((total / historyDays) * 100) / 100;
        }
        const series = (0, cash_flow_forecast_util_1.buildForecastSeries)(today, exports.FORECAST_DAYS, startBalance, events, typicalDailySpend);
        events.sort((a, b) => a.date.getTime() - b.date.getTime());
        return {
            baseCurrency: base,
            startBalance: Math.round(startBalance * 100) / 100,
            typicalDailySpend,
            spendingHistoryShort: historyDays < MIN_HISTORY_DAYS,
            days: series.days,
            events: events.map((e) => ({
                date: (0, cash_flow_forecast_util_1.isoDay)(e.date),
                kind: e.kind,
                label: e.label,
                amount: Math.round(e.amount * 100) / 100,
            })),
            lowest: series.lowest,
            endBalance: series.endBalance,
            fxApproximate,
            walletBalanceUnset,
            irregularDailyIncome,
            expectedInflows: expectedInflows.map((e) => ({
                date: (0, cash_flow_forecast_util_1.isoDay)(e.date),
                kind: e.kind,
                label: e.label,
                amount: Math.round(e.amount * 100) / 100,
            })),
            computedAt: now.toISOString(),
        };
    }
};
exports.CashFlowForecastService = CashFlowForecastService;
exports.CashFlowForecastService = CashFlowForecastService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        wallet_service_1.WalletService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService])
], CashFlowForecastService);
//# sourceMappingURL=cash-flow-forecast.service.js.map