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
exports.RealSalaryService = void 0;
exports.realSalaryCacheKey = realSalaryCacheKey;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const exchange_rate_service_1 = require("../../currency-exchange/exchange-rate.service");
const price_history_service_1 = require("../../price-history/price-history.service");
const fx_1 = require("../../../common/utils/fx");
const category_attribution_1 = require("../../../common/utils/category-attribution");
const coicop_1 = require("./coicop");
const real_salary_util_1 = require("./real-salary.util");
const salary_detect_util_1 = require("./salary-detect.util");
const official_inflation_service_1 = require("./official-inflation.service");
const coicop_classifier_service_1 = require("./coicop-classifier.service");
const CACHE_TTL_SEC = 3600;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_SPEND_MONTHS = 3;
function realSalaryCacheKey(accountId, userId, currency) {
    return `rs:${accountId}:${userId}:${currency}`;
}
let RealSalaryService = class RealSalaryService {
    constructor(prisma, cache, exchangeRateService, priceHistory, official, classifier) {
        this.prisma = prisma;
        this.cache = cache;
        this.exchangeRateService = exchangeRateService;
        this.priceHistory = priceHistory;
        this.official = official;
        this.classifier = classifier;
    }
    async compute(accountId, userId, baseCurrency) {
        const now = new Date();
        const empty = (status, extra = {}) => ({
            status, baseCurrency, country: null, countryGuessed: false, dataMonth: null,
            nominalChangePct: null, personalInflationPct: null, realChangePct: null, requiredRaisePct: null,
            breakdown: [], topDrivers: [], fxApproximate: false, computedAt: now.toISOString(), ...extra,
        });
        const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { encryptionTier: true } });
        if ((account?.encryptionTier ?? 0) >= 2)
            return empty('encrypted');
        const key = realSalaryCacheKey(accountId, userId, baseCurrency);
        const cached = await this.cache.get(key);
        if (cached)
            return cached;
        const user = await this.prisma.user.findUnique({
            where: { id: userId }, select: { timezone: true, inflationCountry: true },
        });
        const explicit = (0, coicop_1.isEurostatCountry)(user?.inflationCountry) ? user.inflationCountry : null;
        const country = explicit ?? (0, coicop_1.countryFromTimezone)(user?.timezone);
        const countryGuessed = !explicit && country !== null;
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency);
        const convert = (amount, from) => (0, fx_1.convertAmount)(amount, from, baseCurrency, rates);
        const profile = await this.prisma.salaryProfile.findUnique({
            where: { userId_accountId: { userId, accountId } },
            select: { salaryKey: true, manualPreviousMonthly: true },
        });
        if (!profile?.salaryKey)
            return empty('no_salary_confirmed', { country, countryGuessed });
        const incomes = await this.loadIncomes(userId, new Date(now.getTime() - 2 * 366 * DAY_MS));
        const nominal = (0, salary_detect_util_1.nominalChange)({
            rows: incomes, salaryKey: profile.salaryKey, now,
            manualPreviousMonthly: profile.manualPreviousMonthly === null ? null : Number(profile.manualPreviousMonthly),
        });
        if (nominal.nominalChangePct === null) {
            return empty('salary_history_short', { country, countryGuessed });
        }
        await this.classifier.ensureClassified(accountId);
        const { spend, months, fxApproximate: spendFx } = await this.loadSpend(accountId, now, convert);
        if (months < MIN_SPEND_MONTHS)
            return empty('spend_under_3_months', { country, countryGuessed });
        const officialData = country ? await this.official.latestFor(country) : null;
        const receipt = await this.priceHistory.getPriceHistory(accountId, '12m');
        const inflation = (0, real_salary_util_1.computePersonalInflation)({
            spend,
            officialRates: officialData?.rates ?? {},
            receiptIndexPct: (0, real_salary_util_1.annualiseHalfYearPct)(receipt.inflationIndex),
            receiptProductCount: receipt.productCount,
        });
        const fxApproximate = spendFx;
        if (!inflation) {
            return empty('no_inflation_source', { country, countryGuessed, fxApproximate });
        }
        const change = (0, real_salary_util_1.realChange)(nominal.nominalChangePct, inflation.inflationPct);
        const result = {
            status: 'ready',
            baseCurrency,
            country,
            countryGuessed,
            dataMonth: officialData?.month ?? null,
            nominalChangePct: nominal.nominalChangePct,
            personalInflationPct: inflation.inflationPct,
            realChangePct: change.realChangePct,
            requiredRaisePct: change.requiredRaisePct,
            breakdown: inflation.breakdown,
            topDrivers: inflation.topDrivers,
            fxApproximate,
            computedAt: now.toISOString(),
        };
        await this.cache.set(key, result, CACHE_TTL_SEC);
        return result;
    }
    async getProfile(accountId, userId) {
        const profile = await this.prisma.salaryProfile.findUnique({
            where: { userId_accountId: { userId, accountId } },
            select: { salaryKey: true, manualPreviousMonthly: true },
        });
        const now = new Date();
        const incomes = await this.loadIncomes(userId, new Date(now.getTime() - 120 * DAY_MS));
        return {
            profile: {
                salaryKey: profile?.salaryKey ?? null,
                manualPreviousMonthly: profile?.manualPreviousMonthly == null ? null : Number(profile.manualPreviousMonthly),
            },
            candidates: (0, salary_detect_util_1.findSalaryCandidates)(incomes, now),
        };
    }
    async saveProfile(accountId, userId, dto) {
        const data = { salaryKey: dto.salaryKey, manualPreviousMonthly: dto.manualPreviousMonthly };
        const saved = await this.prisma.salaryProfile.upsert({
            where: { userId_accountId: { userId, accountId } },
            create: { userId, accountId, ...data },
            update: data,
        });
        await this.bustAccount(accountId);
        return {
            salaryKey: saved.salaryKey ?? null,
            manualPreviousMonthly: saved.manualPreviousMonthly == null ? null : Number(saved.manualPreviousMonthly),
        };
    }
    async listCategories(accountId, baseCurrency) {
        await this.classifier.ensureClassified(accountId);
        const rows = await this.prisma.category.findMany({
            where: { accountId, type: 'expense', isDeleted: false },
            select: { id: true, name: true, icon: true, coicopDivision: true },
            orderBy: { name: 'asc' },
        });
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency);
        const { parts } = await this.loadSpendParts(accountId, new Date(), (a, c) => (0, fx_1.convertAmount)(a, c, baseCurrency, rates));
        const byCategory = new Map();
        for (const p of parts) {
            if (p.categoryId)
                byCategory.set(p.categoryId, (byCategory.get(p.categoryId) ?? 0) + p.amount);
        }
        return rows.map((r) => ({
            id: r.id, name: r.name, icon: r.icon, coicopDivision: (0, coicop_1.isDivision)(r.coicopDivision) ? r.coicopDivision : null,
            spend: Math.round((byCategory.get(r.id) ?? 0) * 100) / 100,
            spendCurrency: baseCurrency,
        }));
    }
    async bustAccount(accountId) {
        await this.cache.delByPrefix(`rs:${accountId}:`);
    }
    async loadIncomes(userId, since) {
        const rows = await this.prisma.income.findMany({
            where: {
                userId,
                isDeleted: false,
                isSplitReceivable: false,
                date: { gte: since },
                account: { isActive: true, encryptionTier: { lt: 2 }, members: { some: { userId } } },
            },
            select: {
                amount: true, currencyCode: true, date: true, description: true, categoryId: true,
                category: { select: { name: true } }, isDebt: true, isDebtRepayment: true, clientId: true,
            },
            orderBy: { date: 'asc' },
        });
        return rows.map((r) => ({
            amount: Number(r.amount), currencyCode: r.currencyCode, date: new Date(r.date),
            description: r.description ?? null, categoryId: r.categoryId ?? null, categoryName: r.category?.name ?? null,
            isDebt: r.isDebt, isDebtRepayment: r.isDebtRepayment, clientId: r.clientId,
        }));
    }
    async loadSpend(accountId, now, convert) {
        const { parts, months, fxApproximate } = await this.loadSpendParts(accountId, now, convert);
        const spend = parts.map((p) => ({ division: p.division, amount: p.amount }));
        return { spend, months, fxApproximate };
    }
    async loadSpendParts(accountId, now, convert) {
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId, isDeleted: false, isDebt: false, isDebtRepayment: false, isPlanned: false,
                isSplitReceivable: false, date: { gte: new Date(now.getTime() - 365 * DAY_MS) },
            },
            select: {
                amount: true, currencyCode: true, date: true, categoryId: true,
                category: { select: { id: true, name: true, coicopDivision: true } },
                categorySplits: {
                    where: { isDeleted: false },
                    select: { categoryId: true, amount: true, category: { select: { id: true, name: true, coicopDivision: true } } },
                },
            },
        });
        const divisionOf = new Map();
        const months = new Set();
        const parts = [];
        let fxApproximate = false;
        for (const e of rows) {
            const d = new Date(e.date);
            months.add(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
            if (e.category?.id && (0, coicop_1.isDivision)(e.category.coicopDivision))
                divisionOf.set(e.category.id, e.category.coicopDivision);
            for (const s of e.categorySplits ?? []) {
                if (s.category?.id && (0, coicop_1.isDivision)(s.category.coicopDivision))
                    divisionOf.set(s.category.id, s.category.coicopDivision);
            }
            for (const part of (0, category_attribution_1.attributeToCategories)(e)) {
                const v = convert(part.amount, e.currencyCode);
                if (v === null) {
                    fxApproximate = true;
                    continue;
                }
                const division = (part.categoryId && divisionOf.get(part.categoryId)) || 'TOTAL';
                parts.push({ categoryId: part.categoryId ?? null, division, amount: v });
            }
        }
        return { parts, months: months.size, fxApproximate };
    }
};
exports.RealSalaryService = RealSalaryService;
exports.RealSalaryService = RealSalaryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        exchange_rate_service_1.ExchangeRateService,
        price_history_service_1.PriceHistoryService,
        official_inflation_service_1.OfficialInflationService,
        coicop_classifier_service_1.CoicopClassifierService])
], RealSalaryService);
//# sourceMappingURL=real-salary.service.js.map