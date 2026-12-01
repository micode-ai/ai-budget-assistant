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
var SafeToSpendService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SafeToSpendService = void 0;
exports.safeToSpendCacheKey = safeToSpendCacheKey;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const wallet_service_1 = require("../wallet/wallet.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const fx_1 = require("../../common/utils/fx");
const upcoming_obligations_1 = require("../../common/utils/upcoming-obligations");
const safe_to_spend_util_1 = require("./safe-to-spend.util");
const financial_month_1 = require("../../common/utils/financial-month");
const cash_flow_forecast_util_1 = require("./cash-flow-forecast.util");
const INCOME_LOOKBACK_DAYS = 90;
const CACHE_TTL_SEC = 300;
function safeToSpendCacheKey(accountId, baseCurrency) {
    return `sts:${accountId}:${baseCurrency}`;
}
let SafeToSpendService = SafeToSpendService_1 = class SafeToSpendService {
    constructor(prisma, walletService, exchangeRateService, cacheService) {
        this.prisma = prisma;
        this.walletService = walletService;
        this.exchangeRateService = exchangeRateService;
        this.cacheService = cacheService;
        this.logger = new common_1.Logger(SafeToSpendService_1.name);
    }
    endOfMonth(now, anchorDay) {
        return (0, financial_month_1.financialMonth)(now, anchorDay).end;
    }
    daysUntil(horizon, now) {
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const horizonMidnight = new Date(horizon.getFullYear(), horizon.getMonth(), horizon.getDate());
        const diff = Math.round((horizonMidnight.getTime() - todayMidnight.getTime()) / (24 * 60 * 60 * 1000));
        return Math.max(1, diff + 1);
    }
    async inferMonthlyIncome(accountId, base, rates, endOfCurrentMonth, now) {
        const since = new Date(now);
        since.setDate(since.getDate() - INCOME_LOOKBACK_DAYS);
        const incomes = await this.prisma.income.findMany({
            where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: since } },
            select: { amount: true, currencyCode: true, description: true, date: true },
            orderBy: { date: 'asc' },
        });
        if (incomes.length < cash_flow_forecast_util_1.MIN_OCCURRENCES) {
            return { expectedIncome: 0, nextDate: null, fxApproximate: false };
        }
        let bestExpected = 0;
        let bestNextDate = null;
        let fxApproximate = false;
        for (const series of (0, cash_flow_forecast_util_1.detectMonthlyIncomeSeries)(incomes)) {
            const { amount, currencyCode } = series;
            const nextDate = new Date(series.lastDate.getTime() + series.avgGapMs);
            if (nextDate > endOfCurrentMonth)
                continue;
            if (nextDate < now)
                continue;
            let converted = amount;
            if (rates && currencyCode !== base) {
                converted = (0, fx_1.convertAmount)(amount, currencyCode, base, rates);
                if (converted != null) {
                    fxApproximate = true;
                }
                else {
                    continue;
                }
            }
            else if (!rates && currencyCode !== base) {
                continue;
            }
            if (converted != null && converted > bestExpected) {
                bestExpected = converted;
                bestNextDate = nextDate;
            }
        }
        return {
            expectedIncome: Math.round(bestExpected * 100) / 100,
            nextDate: bestNextDate,
            fxApproximate,
        };
    }
    async sumUpcomingSubscriptions(accountId, horizon, base, rates, now) {
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const { subscriptions: subs } = await (0, upcoming_obligations_1.loadUpcomingObligations)(this.prisma, accountId, { recurring: false });
        let total = 0;
        let fxApproximate = false;
        for (const sub of subs) {
            const amount = Number(sub.amount);
            const cycle = sub.billingCycle;
            let convertedAmount = amount;
            if (rates && sub.currencyCode !== base) {
                convertedAmount = (0, fx_1.convertAmount)(amount, sub.currencyCode, base, rates);
                if (convertedAmount != null) {
                    fxApproximate = true;
                }
                else {
                    continue;
                }
            }
            else if (!rates && sub.currencyCode !== base) {
                continue;
            }
            total += convertedAmount * (0, cash_flow_forecast_util_1.subscriptionOccurrences)(new Date(sub.nextRenewalDate), cycle, today, horizon).length;
        }
        return { total: Math.round(total * 100) / 100, fxApproximate };
    }
    async sumUpcomingRecurring(accountId, horizon, base, rates, now) {
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const { recurring } = await (0, upcoming_obligations_1.loadUpcomingObligations)(this.prisma, accountId, { subscriptions: false });
        let total = 0;
        let fxApproximate = false;
        for (const template of recurring) {
            const period = template.recurringPeriod;
            const amount = Number(template.amount);
            let convertedAmount = amount;
            if (rates && template.currencyCode !== base) {
                convertedAmount = (0, fx_1.convertAmount)(amount, template.currencyCode, base, rates);
                if (convertedAmount != null) {
                    fxApproximate = true;
                }
                else {
                    continue;
                }
            }
            else if (!rates && template.currencyCode !== base) {
                continue;
            }
            total += convertedAmount * (0, cash_flow_forecast_util_1.recurringOccurrences)(new Date(template.date), period, today, horizon).length;
        }
        return { total: Math.round(total * 100) / 100, fxApproximate };
    }
    async sumGoalContributions(accountId, daysRemaining, base, rates, now) {
        const goals = await this.prisma.savingsGoal.findMany({
            where: { accountId, status: 'active' },
            select: {
                id: true,
                name: true,
                targetAmount: true,
                currentAmount: true,
                currencyCode: true,
                deadline: true,
            },
        });
        let total = 0;
        let fxApproximate = false;
        const goalDetails = [];
        for (const goal of goals) {
            const target = Number(goal.targetAmount);
            const current = Number(goal.currentAmount);
            const remaining = target - current;
            if (remaining <= 0)
                continue;
            const deadline = new Date(goal.deadline);
            const msLeft = deadline.getTime() - now.getTime();
            if (msLeft <= 0)
                continue;
            const daysLeft = msLeft / (24 * 60 * 60 * 1000);
            const monthsLeft = daysLeft / 30;
            if (monthsLeft <= 0)
                continue;
            const dailyPace = remaining / daysLeft;
            const dueDuringHorizon = dailyPace * daysRemaining;
            let convertedDue = dueDuringHorizon;
            if (rates && goal.currencyCode !== base) {
                convertedDue = (0, fx_1.convertAmount)(dueDuringHorizon, goal.currencyCode, base, rates);
                if (convertedDue != null) {
                    fxApproximate = true;
                }
                else {
                    continue;
                }
            }
            else if (!rates && goal.currencyCode !== base) {
                continue;
            }
            const convertedDailyPace = convertedDue / daysRemaining;
            total += convertedDue;
            goalDetails.push({
                id: goal.id,
                name: goal.name,
                currencyCode: goal.currencyCode,
                remaining,
                monthsLeft,
                dailyPace,
                convertedDailyPace,
            });
        }
        return { total: Math.round(total * 100) / 100, fxApproximate, goals: goalDetails };
    }
    async compute(accountId, _userId, baseCurrency) {
        const cacheKey = safeToSpendCacheKey(accountId, baseCurrency);
        const cached = await this.cacheService.get(cacheKey);
        if (cached) {
            this.logger.log(`[sts] cache hit ${cacheKey}`);
            return cached;
        }
        const result = await this.computeUncached(accountId, baseCurrency);
        await this.cacheService.set(cacheKey, result, CACHE_TTL_SEC);
        return result;
    }
    async computeUncached(accountId, baseCurrency) {
        const now = new Date();
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency);
        let fxApproximate = false;
        const [walletSummary, walletBalanceUnset] = await Promise.all([
            this.walletService.getSummary(accountId),
            this.walletService.isBalanceUnset(accountId),
        ]);
        let walletBalance = 0;
        for (const bal of walletSummary.balances) {
            const b = bal.currentBalance;
            if (bal.currencyCode === baseCurrency) {
                walletBalance += b;
            }
            else if (rates) {
                const conv = (0, fx_1.convertAmount)(b, bal.currencyCode, baseCurrency, rates);
                if (conv != null) {
                    walletBalance += conv;
                    fxApproximate = true;
                }
                else {
                    fxApproximate = true;
                }
            }
            else {
                fxApproximate = true;
            }
        }
        walletBalance = Math.round(walletBalance * 100) / 100;
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { monthAnchorDay: true },
        });
        const endOfCurrentMonth = this.endOfMonth(now, account?.monthAnchorDay ?? null);
        const incomeInference = await this.inferMonthlyIncome(accountId, baseCurrency, rates, endOfCurrentMonth, now);
        if (incomeInference.fxApproximate)
            fxApproximate = true;
        let horizonDate;
        let incomeInferred = false;
        let expectedIncome = 0;
        if (incomeInference.nextDate && incomeInference.expectedIncome > 0) {
            horizonDate = incomeInference.nextDate < endOfCurrentMonth
                ? incomeInference.nextDate
                : endOfCurrentMonth;
            incomeInferred = true;
            expectedIncome = incomeInference.expectedIncome;
        }
        else {
            horizonDate = endOfCurrentMonth;
            incomeInferred = false;
            expectedIncome = 0;
        }
        const daysRemaining = this.daysUntil(horizonDate, now);
        const subResult = await this.sumUpcomingSubscriptions(accountId, horizonDate, baseCurrency, rates, now);
        if (subResult.fxApproximate)
            fxApproximate = true;
        const recurResult = await this.sumUpcomingRecurring(accountId, horizonDate, baseCurrency, rates, now);
        if (recurResult.fxApproximate)
            fxApproximate = true;
        const goalResult = await this.sumGoalContributions(accountId, daysRemaining, baseCurrency, rates, now);
        if (goalResult.fxApproximate)
            fxApproximate = true;
        const formulaResult = (0, safe_to_spend_util_1.computeSafeToSpend)({
            walletBalance,
            expectedIncome,
            upcomingSubscriptions: subResult.total,
            upcomingRecurring: recurResult.total,
            goalContributions: goalResult.total,
            buffer: 0,
            daysRemaining,
        });
        const horizonIso = `${horizonDate.getFullYear()}-${String(horizonDate.getMonth() + 1).padStart(2, '0')}-${String(horizonDate.getDate()).padStart(2, '0')}`;
        const response = {
            baseCurrency,
            safeToSpendToday: formulaResult.safeToSpendToday,
            projectedAvailable: formulaResult.projectedAvailable,
            daysRemaining,
            horizonDate: horizonIso,
            incomeInferred,
            fxApproximate,
            walletBalanceUnset,
            breakdown: {
                walletBalance,
                expectedIncome,
                upcomingSubscriptions: subResult.total,
                upcomingRecurring: recurResult.total,
                goalContributions: goalResult.total,
                buffer: 0,
            },
            computedAt: now.toISOString(),
        };
        return response;
    }
    async checkAffordability(accountId, userId, baseCurrency, amount, currencyCode) {
        const sts = await this.compute(accountId, userId, baseCurrency);
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency);
        let amountInBase = amount;
        if (currencyCode !== baseCurrency) {
            const conv = rates ? (0, fx_1.convertAmount)(amount, currencyCode, baseCurrency, rates) : null;
            if (conv === null || conv === undefined) {
                return {
                    affordable: false,
                    amount,
                    currencyCode,
                    safeToSpendToday: sts.safeToSpendToday,
                    amountInBase: 0,
                    reasonCode: 'currency_unconvertible',
                    baseCurrency,
                };
            }
            amountInBase = conv;
        }
        amountInBase = Math.round(amountInBase * 100) / 100;
        const { safeToSpendToday, projectedAvailable } = sts;
        let affordable;
        let reasonCode;
        let goalImpact;
        let suggestedDate;
        if (amountInBase <= safeToSpendToday) {
            affordable = true;
            reasonCode = 'within_safe';
        }
        else if (amountInBase <= projectedAvailable && projectedAvailable > 0) {
            affordable = true;
            reasonCode = 'within_available_tight';
        }
        else if (projectedAvailable <= 0 || amountInBase > projectedAvailable) {
            if (sts.incomeInferred && sts.breakdown.expectedIncome > 0) {
                const availableAfterIncome = projectedAvailable + sts.breakdown.expectedIncome;
                if (amountInBase <= availableAfterIncome) {
                    affordable = false;
                    reasonCode = 'wait_until_income';
                    suggestedDate = sts.horizonDate;
                }
                else {
                    affordable = false;
                    reasonCode = 'over_available';
                }
            }
            else {
                affordable = false;
                reasonCode = 'over_available';
            }
        }
        else {
            affordable = false;
            reasonCode = 'over_available';
        }
        if (affordable && (reasonCode === 'within_safe' || reasonCode === 'within_available_tight')) {
            const now = new Date();
            const goalDetailResult = await this.getGoalDetailsForAffordability(accountId, baseCurrency, rates, amountInBase, sts.daysRemaining, now);
            if (goalDetailResult) {
                affordable = true;
                reasonCode = 'delays_goal';
                goalImpact = goalDetailResult;
            }
        }
        return {
            affordable,
            amount,
            currencyCode,
            safeToSpendToday,
            amountInBase,
            reasonCode,
            goalImpact,
            suggestedDate,
            baseCurrency,
        };
    }
    async getGoalDetailsForAffordability(accountId, base, rates, amountInBase, daysRemaining, now) {
        const goalResult = await this.sumGoalContributions(accountId, daysRemaining, base, rates, now);
        if (goalResult.goals.length === 0)
            return null;
        let worstSlipDays = 0;
        let worstGoalName = '';
        for (const goal of goalResult.goals) {
            if (goal.convertedDailyPace <= 0 || goal.monthsLeft <= 0)
                continue;
            const purchaseDailyDrain = amountInBase / Math.max(1, daysRemaining);
            const newDailyPace = goal.convertedDailyPace - purchaseDailyDrain;
            if (newDailyPace >= goal.convertedDailyPace)
                continue;
            const daysLeft = goal.monthsLeft * 30;
            const originalDaysNeeded = daysLeft;
            const newDailyPaceNative = goal.dailyPace - (purchaseDailyDrain * (goal.remaining / Math.max(1, goal.convertedDailyPace * daysRemaining)));
            if (newDailyPaceNative <= 0) {
                const slipDays = Math.ceil(daysLeft);
                if (slipDays > worstSlipDays) {
                    worstSlipDays = slipDays;
                    worstGoalName = goal.name;
                }
                continue;
            }
            const newDaysNeeded = goal.remaining / newDailyPaceNative;
            const slipDays = Math.max(0, Math.ceil(newDaysNeeded - originalDaysNeeded));
            if (slipDays > 0 && slipDays > worstSlipDays) {
                worstSlipDays = slipDays;
                worstGoalName = goal.name;
            }
        }
        if (worstSlipDays > 0 && worstGoalName) {
            return { goalName: worstGoalName, slipDays: worstSlipDays };
        }
        return null;
    }
};
exports.SafeToSpendService = SafeToSpendService;
exports.SafeToSpendService = SafeToSpendService = SafeToSpendService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        wallet_service_1.WalletService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService])
], SafeToSpendService);
//# sourceMappingURL=safe-to-spend.service.js.map