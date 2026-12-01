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
var VoiceDigestFactsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceDigestFactsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const safe_to_spend_service_1 = require("../insights/safe-to-spend.service");
const inflation_shield_service_1 = require("../insights/inflation-shield.service");
const shopping_list_service_1 = require("../shopping-list/shopping-list.service");
const real_salary_service_1 = require("../insights/real-salary/real-salary.service");
const coicop_classifier_service_1 = require("../insights/real-salary/coicop-classifier.service");
const fx_1 = require("../../common/utils/fx");
const category_attribution_1 = require("../../common/utils/category-attribution");
const expense_filters_1 = require("../../common/utils/expense-filters");
const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7;
const WINDOW_COUNT = 9;
const PRIOR_WINDOW_COUNT = WINDOW_COUNT - 1;
const HOUSING_UTILITIES_DIVISION = 'CP04';
function partDivisions(row) {
    const splits = row.categorySplits ?? [];
    if (splits.length > 0) {
        return splits.map((s) => s.category?.coicopDivision ?? null);
    }
    return [row.category?.coicopDivision ?? null];
}
function windowIndexFor(date, now) {
    const t = date.getTime();
    const nowMs = now.getTime();
    for (let k = 0; k < WINDOW_COUNT; k += 1) {
        const lower = nowMs - WINDOW_DAYS * (k + 1) * DAY_MS;
        const upper = nowMs - WINDOW_DAYS * k * DAY_MS;
        if (t >= lower && t < upper)
            return k;
    }
    return null;
}
function errorMessage(err) {
    return err instanceof Error ? err.message : String(err);
}
let VoiceDigestFactsService = VoiceDigestFactsService_1 = class VoiceDigestFactsService {
    constructor(prisma, exchangeRateService, safeToSpend, inflationShield, shoppingList, realSalary, coicopClassifier) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
        this.safeToSpend = safeToSpend;
        this.inflationShield = inflationShield;
        this.shoppingList = shoppingList;
        this.realSalary = realSalary;
        this.coicopClassifier = coicopClassifier;
        this.logger = new common_1.Logger(VoiceDigestFactsService_1.name);
    }
    async gather(accountId, userId, baseCurrency, now) {
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency);
        const convert = (amount, from) => (0, fx_1.convertAmount)(amount, from, baseCurrency, rates);
        try {
            await this.coicopClassifier.ensureClassified(accountId);
        }
        catch (err) {
            this.logger.warn(`VoiceDigestFactsService.ensureClassified failed: ${errorMessage(err)}`);
        }
        const spend = await this.loadSpend(accountId, baseCurrency, now, convert);
        const { safeToSpendToday, daysToIncome } = await this.loadSafeToSpend(accountId, userId, baseCurrency);
        const shieldItem = await this.loadShieldItem(accountId, userId, baseCurrency);
        const restockNames = await this.loadRestockNames(accountId);
        const realChangePct = await this.loadRealChangePct(accountId, userId, baseCurrency);
        return {
            currency: baseCurrency,
            weekTotal: spend.weekTotal,
            priorWeekTotals: spend.priorWeekTotals,
            categoryWeek: spend.categoryWeek,
            categoryUsual: spend.categoryUsual,
            safeToSpendToday,
            daysToIncome,
            shieldItem,
            restockNames,
            realChangePct,
        };
    }
    async loadSpend(accountId, baseCurrency, now, convert) {
        const empty = {
            weekTotal: 0,
            priorWeekTotals: new Array(PRIOR_WINDOW_COUNT).fill(0),
            categoryWeek: [],
            categoryUsual: [],
        };
        let rows;
        try {
            rows = (await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isPlanned: false,
                    isRecurring: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: new Date(now.getTime() - WINDOW_COUNT * WINDOW_DAYS * DAY_MS) },
                },
                select: {
                    amount: true,
                    currencyCode: true,
                    date: true,
                    categoryId: true,
                    category: { select: { id: true, name: true, coicopDivision: true } },
                    categorySplits: {
                        where: { isDeleted: false },
                        select: {
                            categoryId: true,
                            amount: true,
                            category: { select: { id: true, name: true, coicopDivision: true } },
                        },
                    },
                },
            }));
        }
        catch (err) {
            this.logger.warn(`VoiceDigestFactsService.loadSpend failed: ${errorMessage(err)}`);
            return empty;
        }
        const windowTotals = new Array(WINDOW_COUNT).fill(0);
        const windowCategoryTotals = Array.from({ length: WINDOW_COUNT }, () => new Map());
        for (const row of rows) {
            const idx = windowIndexFor(new Date(row.date), now);
            if (idx === null)
                continue;
            const parts = (0, category_attribution_1.attributeToCategories)(row);
            const divisions = partDivisions(row);
            for (let i = 0; i < parts.length; i += 1) {
                if (divisions[i] === HOUSING_UTILITIES_DIVISION)
                    continue;
                const part = parts[i];
                const converted = convert(part.amount, row.currencyCode);
                if (converted === null)
                    continue;
                windowTotals[idx] += converted;
                if (part.categoryName && part.categoryName !== 'Uncategorized') {
                    const map = windowCategoryTotals[idx];
                    map.set(part.categoryName, (map.get(part.categoryName) ?? 0) + converted);
                }
            }
        }
        const [weekWindow, ...priorWindows] = windowCategoryTotals;
        const categoryWeek = Array.from(weekWindow.entries()).map(([name, total]) => ({ name, total }));
        const usualSums = new Map();
        for (const map of priorWindows) {
            for (const [name, total] of map.entries()) {
                usualSums.set(name, (usualSums.get(name) ?? 0) + total);
            }
        }
        const categoryUsual = Array.from(usualSums.entries()).map(([name, sum]) => ({
            name,
            total: sum / PRIOR_WINDOW_COUNT,
        }));
        return {
            weekTotal: windowTotals[0],
            priorWeekTotals: windowTotals.slice(1),
            categoryWeek,
            categoryUsual,
        };
    }
    async loadSafeToSpend(accountId, userId, baseCurrency) {
        try {
            const sts = await this.safeToSpend.compute(accountId, userId, baseCurrency);
            return {
                safeToSpendToday: sts.safeToSpendToday,
                daysToIncome: sts.incomeInferred ? sts.daysRemaining : null,
            };
        }
        catch (err) {
            this.logger.warn(`VoiceDigestFactsService.loadSafeToSpend failed: ${errorMessage(err)}`);
            return { safeToSpendToday: null, daysToIncome: null };
        }
    }
    async loadShieldItem(accountId, userId, baseCurrency) {
        try {
            const shield = await this.inflationShield.getShield(accountId, userId, baseCurrency);
            let best = null;
            for (const item of shield.items) {
                if (item.monthlyChangePct <= 0)
                    continue;
                if (!best || item.monthlyChangePct > best.monthlyChangePct)
                    best = item;
            }
            return best ? { name: best.canonicalName, monthlyChangePct: best.monthlyChangePct } : null;
        }
        catch (err) {
            this.logger.warn(`VoiceDigestFactsService.loadShieldItem failed: ${errorMessage(err)}`);
            return null;
        }
    }
    async loadRestockNames(accountId) {
        try {
            const restock = await this.shoppingList.getRestockSuggestions(accountId);
            return restock.map((r) => r.canonicalName);
        }
        catch (err) {
            this.logger.warn(`VoiceDigestFactsService.loadRestockNames failed: ${errorMessage(err)}`);
            return [];
        }
    }
    async loadRealChangePct(accountId, userId, baseCurrency) {
        try {
            const rs = await this.realSalary.compute(accountId, userId, baseCurrency);
            return rs.status === 'ready' ? rs.realChangePct : null;
        }
        catch (err) {
            this.logger.warn(`VoiceDigestFactsService.loadRealChangePct failed: ${errorMessage(err)}`);
            return null;
        }
    }
};
exports.VoiceDigestFactsService = VoiceDigestFactsService;
exports.VoiceDigestFactsService = VoiceDigestFactsService = VoiceDigestFactsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService,
        safe_to_spend_service_1.SafeToSpendService,
        inflation_shield_service_1.InflationShieldService,
        shopping_list_service_1.ShoppingListService,
        real_salary_service_1.RealSalaryService,
        coicop_classifier_service_1.CoicopClassifierService])
], VoiceDigestFactsService);
//# sourceMappingURL=voice-digest-facts.service.js.map