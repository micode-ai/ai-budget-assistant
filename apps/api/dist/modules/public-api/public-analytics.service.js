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
exports.PublicAnalyticsService = void 0;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../common/cache/cache.service");
const category_attribution_1 = require("../../common/utils/category-attribution");
const expense_filters_1 = require("../../common/utils/expense-filters");
const fx_1 = require("../../common/utils/fx");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const public_analytics_dto_1 = require("./dto/public-analytics.dto");
const list_feed_util_1 = require("./list-feed.util");
const public_api_error_1 = require("./public-api-error");
const public_encryption_fields_1 = require("./public-encryption-fields");
const CACHE_TTL_SEC = 60;
const DAY_MS = 86_400_000;
const AMOUNT_SELECT = { amount: true, currencyCode: true, date: true };
const CATEGORY_REF = { select: { id: true, name: true } };
const toCents = (amount) => Math.round(amount * 100);
const money = (cents) => (cents / 100).toFixed(2);
function invalid(field, message) {
    return new public_api_error_1.PublicApiError(400, 'validation_failed', 'The request is invalid.', {
        fields: { [field]: [message] },
    });
}
function monthsOf(from, to) {
    const out = [];
    let y = Number(from.slice(0, 4));
    let m = Number(from.slice(5, 7));
    const last = to.slice(0, 7);
    for (;;) {
        const key = `${y}-${String(m).padStart(2, '0')}`;
        out.push(key);
        if (key >= last)
            return out;
        m += 1;
        if (m > 12) {
            m = 1;
            y += 1;
        }
    }
}
class Fx {
    constructor(currency, rates) {
        this.currency = currency;
        this.rates = rates;
        this.converted = false;
        this.approximate = false;
    }
    static async for(provider, currency, rows) {
        const foreign = rows.some((r) => r.currencyCode !== currency);
        return new Fx(currency, foreign ? await (0, fx_1.getRatesSafe)(provider, currency) : null);
    }
    cents(amount, from) {
        const value = (0, fx_1.convertAmount)(Number(amount) || 0, from, this.currency, this.rates);
        if (value === null) {
            this.approximate = true;
            return null;
        }
        if (from !== this.currency)
            this.converted = true;
        return toCents(value);
    }
}
let PublicAnalyticsService = class PublicAnalyticsService {
    constructor(prisma, exchangeRates, cache) {
        this.prisma = prisma;
        this.exchangeRates = exchangeRates;
        this.cache = cache;
    }
    async summary(accountId, userId, q, _tier) {
        const computed = await this.run(accountId, userId, 'summary', q, undefined, async (currency) => {
            const { expenses, incomes, fx } = await this.loadAmounts(accountId, q, currency);
            const exp = sumBy(expenses, fx, () => 'all');
            const inc = sumBy(incomes, fx, () => 'all');
            const spent = exp.totals.get('all') ?? 0;
            const earned = inc.totals.get('all') ?? 0;
            return {
                ...envelope(q, currency, fx),
                total_income: money(earned),
                total_expenses: money(spent),
                net: money(earned - spent),
                transaction_count: exp.counted + inc.counted,
            };
        });
        return { ...computed, encrypted_fields: [] };
    }
    async byCategory(accountId, userId, q, tier) {
        const computed = await this.run(accountId, userId, 'by-category', q, q.type, async (currency) => {
            const select = {
                ...AMOUNT_SELECT,
                categoryId: true,
                category: CATEGORY_REF,
                ...(q.type === 'expense'
                    ? {
                        categorySplits: {
                            where: { isDeleted: false },
                            select: { categoryId: true, amount: true, category: CATEGORY_REF },
                        },
                    }
                    : {}),
            };
            const rows = (await this.load(accountId, q, q.type, select));
            const fx = await Fx.for(this.exchangeRates, currency, rows);
            const byId = new Map();
            for (const row of rows) {
                if (fx.cents(row.amount, row.currencyCode) === null)
                    continue;
                for (const share of (0, category_attribution_1.attributeToCategories)(row)) {
                    const id = share.categoryId ?? null;
                    const entry = byId.get(id) ?? {
                        name: id === null ? null : share.categoryName,
                        cents: 0,
                    };
                    entry.cents += fx.cents(share.amount, row.currencyCode) ?? 0;
                    byId.set(id, entry);
                }
            }
            const total = [...byId.values()].reduce((s, e) => s + e.cents, 0);
            const data = [...byId.entries()]
                .sort(([, a], [, b]) => b.cents - a.cents)
                .map(([id, e]) => ({
                category_id: id,
                category_name: e.name,
                amount: money(e.cents),
                share: total > 0 ? Math.round((e.cents / total) * 10_000) / 10_000 : 0,
            }));
            return { ...envelope(q, currency, fx), data };
        });
        if (tier < 1)
            return { ...computed, encrypted_fields: [] };
        return {
            ...computed,
            data: computed.data.map((d) => ({ ...d, category_name: null })),
            encrypted_fields: [...public_encryption_fields_1.ANALYTICS_BY_CATEGORY_TIER1_ENCRYPTED_FIELDS],
        };
    }
    async monthly(accountId, userId, q, _tier) {
        const computed = await this.run(accountId, userId, 'monthly', q, undefined, async (currency) => {
            const { expenses, incomes, fx } = await this.loadAmounts(accountId, q, currency);
            const monthOf = (r) => r.date.toISOString().slice(0, 7);
            const exp = sumBy(expenses, fx, monthOf).totals;
            const inc = sumBy(incomes, fx, monthOf).totals;
            const data = monthsOf(q.from, q.to).map((month) => {
                const spent = exp.get(month) ?? 0;
                const earned = inc.get(month) ?? 0;
                return {
                    month,
                    income: money(earned),
                    expenses: money(spent),
                    net: money(earned - spent),
                };
            });
            return { ...envelope(q, currency, fx), data };
        });
        return { ...computed, encrypted_fields: [] };
    }
    async run(accountId, userId, route, q, type, compute) {
        assertRange(route, q.from, q.to);
        if (q.currency !== undefined &&
            !exchange_rate_service_1.SUPPORTED_RATE_CURRENCIES.includes(q.currency)) {
            throw invalid('currency', `currency must be one of ${exchange_rate_service_1.SUPPORTED_RATE_CURRENCIES.join(', ')}`);
        }
        const currency = q.currency ?? (await this.grantorCurrency(userId));
        const key = `pa:an:${accountId}:${route}:${q.from}:${q.to}:${type ?? '-'}:${currency}`;
        const hit = await this.cache.get(key);
        if (hit)
            return hit;
        const result = await compute(currency);
        await this.cache.set(key, result, CACHE_TTL_SEC);
        return result;
    }
    async loadAmounts(accountId, q, currency) {
        const [expenses, incomes] = await Promise.all([
            this.load(accountId, q, 'expense', AMOUNT_SELECT),
            this.load(accountId, q, 'income', AMOUNT_SELECT),
        ]);
        const fx = await Fx.for(this.exchangeRates, currency, [...expenses, ...incomes]);
        return { expenses, incomes, fx };
    }
    async grantorCurrency(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { currencyCode: true },
        });
        return user?.currencyCode || 'USD';
    }
    load(accountId, q, kind, select) {
        const where = {
            accountId,
            isDeleted: false,
            ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            ...(kind === 'expense' ? { isPlanned: false } : {}),
            date: (0, list_feed_util_1.dateRangeFilter)(q.from, q.to),
        };
        return kind === 'expense'
            ? this.prisma.expense.findMany({ where, select })
            : this.prisma.income.findMany({ where, select });
    }
};
exports.PublicAnalyticsService = PublicAnalyticsService;
exports.PublicAnalyticsService = PublicAnalyticsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService])
], PublicAnalyticsService);
function envelope(q, currency, fx) {
    return {
        currency,
        from: q.from,
        to: q.to,
        fx_converted: fx.converted,
        fx_approximate: fx.approximate,
    };
}
function sumBy(rows, fx, keyOf) {
    const totals = new Map();
    let counted = 0;
    for (const row of rows) {
        const cents = fx.cents(row.amount, row.currencyCode);
        if (cents === null)
            continue;
        counted += 1;
        const key = keyOf(row);
        totals.set(key, (totals.get(key) ?? 0) + cents);
    }
    return { totals, counted };
}
function assertRange(route, from, to) {
    if (to < from)
        throw invalid('to', 'to must not be earlier than from');
    if (route === 'monthly') {
        const index = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
        if (index(to) - index(from) + 1 > public_analytics_dto_1.ANALYTICS_MAX_MONTHS) {
            throw invalid('to', `the range must cover at most ${public_analytics_dto_1.ANALYTICS_MAX_MONTHS} calendar months`);
        }
        return;
    }
    const days = ((0, list_feed_util_1.utcDay)(to).getTime() - (0, list_feed_util_1.utcDay)(from).getTime()) / DAY_MS + 1;
    if (days > public_analytics_dto_1.ANALYTICS_MAX_DAYS)
        throw invalid('to', `the range must cover at most ${public_analytics_dto_1.ANALYTICS_MAX_DAYS} days`);
}
//# sourceMappingURL=public-analytics.service.js.map