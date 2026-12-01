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
exports.AllAccountsService = void 0;
exports.allAccountsCacheKey = allAccountsCacheKey;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const category_attribution_1 = require("../../common/utils/category-attribution");
const all_accounts_util_1 = require("./all-accounts.util");
const CACHE_TTL_SEC = 120;
function allAccountsCacheKey(userId, currency, language, start, end, includedIds, groupId = null) {
    return `aa:${userId}:${currency}:${language}:${start}:${end}:${[...includedIds].sort().join(',')}${groupId ? `:g=${groupId}` : ''}`;
}
const CATEGORY_NODE = { select: { name: true, systemKey: true, nameCustomized: true, type: true } };
const CATEGORY_WITH_PARENT = {
    select: { name: true, systemKey: true, nameCustomized: true, type: true, parent: CATEGORY_NODE },
};
const day = (s) => new Date(`${s}T00:00:00.000Z`);
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);
let AllAccountsService = class AllAccountsService {
    constructor(prisma, exchangeRateService, cache) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
        this.cache = cache;
    }
    async resolve(userId, filter) {
        const memberships = await this.prisma.accountMember.findMany({
            where: { userId },
            select: {
                role: true,
                account: { select: { id: true, name: true, type: true, encryptionTier: true, _count: { select: { members: true } } } },
            },
        });
        const excluded = new Set(filter.exclude);
        const only = filter.onlyAccountIds ? new Set(filter.onlyAccountIds) : null;
        const tierById = new Map();
        const accounts = memberships.map((m) => {
            const a = m.account;
            const tier = a.encryptionTier ?? 0;
            tierById.set(a.id, tier);
            const encrypted = tier >= 2;
            return {
                id: a.id,
                name: a.name,
                type: a.type,
                role: m.role,
                encrypted,
                shared: a.type === 'shared' || a.type === 'trip' || (a._count?.members ?? 0) > 1,
                included: !encrypted && !excluded.has(a.id) && (only === null || only.has(a.id)),
            };
        });
        return { accounts, includedIds: accounts.filter((a) => a.included).map((a) => a.id), tierById };
    }
    async loadLedger(userId, base, language, start, end, filter) {
        const resolved = await this.resolve(userId, filter);
        const rows = await this.loadRows(resolved, base, language, start, end);
        return { accounts: resolved.accounts, includedIds: resolved.includedIds, rows };
    }
    async loadRows(resolved, base, language, start, end) {
        const { includedIds, tierById } = resolved;
        if (includedIds.length === 0)
            return [];
        const dateWhere = { gte: day(start), lte: day(end) };
        const [rates, expenses, incomes, transfers] = await Promise.all([
            (0, fx_1.getRatesSafe)(this.exchangeRateService, base),
            this.prisma.expense.findMany({
                where: { accountId: { in: includedIds }, isDeleted: false, date: dateWhere },
                select: {
                    accountId: true,
                    amount: true,
                    currencyCode: true,
                    date: true,
                    description: true,
                    isPlanned: true,
                    isSplitReceivable: true,
                    categoryId: true,
                    category: CATEGORY_WITH_PARENT,
                    categorySplits: { where: { isDeleted: false }, select: { categoryId: true, amount: true, category: CATEGORY_WITH_PARENT } },
                },
            }),
            this.prisma.income.findMany({
                where: { accountId: { in: includedIds }, isDeleted: false, date: dateWhere },
                select: {
                    id: true,
                    accountId: true,
                    amount: true,
                    currencyCode: true,
                    date: true,
                    description: true,
                    isSplitReceivable: true,
                    category: CATEGORY_WITH_PARENT,
                },
            }),
            this.prisma.accountTransfer.findMany({
                where: { countAsIncome: true, isDeleted: false, linkedIncomeId: { not: null }, fromAccountId: { in: includedIds } },
                select: { linkedIncomeId: true },
            }),
        ]);
        const internalIncomeIds = new Set(transfers.map((t) => t.linkedIncomeId));
        const toBase = (amount, cur) => (0, fx_1.convertAmount)(amount, cur, base, rates);
        const opts = (accountId) => ({ language, namesReadable: (tierById.get(accountId) ?? 0) < 1 });
        const rows = [];
        for (const e of expenses) {
            const note = e.isPlanned ? 'planned' : e.isSplitReceivable ? 'splitReceivable' : null;
            const parts = (0, category_attribution_1.attributeToCategories)({
                amount: e.amount,
                categoryId: e.categoryId,
                category: e.category,
                categorySplits: e.categorySplits,
            });
            const hasSplits = (e.categorySplits?.length ?? 0) > 0;
            parts.forEach((p, i) => {
                const cat = hasSplits ? (e.categorySplits[i].category ?? null) : (e.category ?? null);
                rows.push({
                    accountId: e.accountId,
                    kind: 'expense',
                    date: isoDay(e.date),
                    description: e.description ?? '',
                    amount: p.amount,
                    currencyCode: e.currencyCode,
                    amountBase: toBase(p.amount, e.currencyCode),
                    category: (0, all_accounts_util_1.mergedCategory)(cat, opts(e.accountId), 'expense'),
                    note,
                });
            });
        }
        for (const i of incomes) {
            const note = i.isSplitReceivable ? 'splitReceivable' : internalIncomeIds.has(i.id) ? 'internalTransfer' : null;
            const amount = Number(i.amount) || 0;
            rows.push({
                accountId: i.accountId,
                kind: 'income',
                date: isoDay(i.date),
                description: i.description ?? '',
                amount,
                currencyCode: i.currencyCode,
                amountBase: toBase(amount, i.currencyCode),
                category: (0, all_accounts_util_1.mergedCategory)(i.category ?? null, opts(i.accountId), 'income'),
                note,
            });
        }
        return rows;
    }
    async getAnalytics(user, q) {
        const base = user.currencyCode || 'USD';
        const u = await this.prisma.user.findUnique({ where: { id: user.id }, select: { language: true } });
        const language = u?.language || 'en';
        const resolved = await this.resolve(user.id, { exclude: q.exclude, onlyAccountIds: q.onlyAccountIds });
        const key = allAccountsCacheKey(user.id, base, language, q.start, q.end, resolved.includedIds, q.groupId);
        const cached = await this.cache.get(key);
        if (cached)
            return cached;
        const prev = (0, all_accounts_util_1.previousPeriod)(q.start, q.end);
        const [rows, prevRows] = await Promise.all([
            this.loadRows(resolved, base, language, q.start, q.end),
            this.loadRows(resolved, base, language, prev.start, prev.end),
        ]);
        const cur = (0, all_accounts_util_1.aggregateLedger)(rows, resolved.includedIds, q.start, q.end);
        const prevAgg = (0, all_accounts_util_1.aggregateLedger)(prevRows, resolved.includedIds, prev.start, prev.end);
        const accounts = resolved.accounts.map((a) => {
            const m = cur.perAccount[a.id] ?? { spent: 0, income: 0, net: 0 };
            const p = prevAgg.perAccount[a.id];
            return { ...a, ...m, prevSpent: a.included && p ? p.spent : null, prevIncome: a.included && p ? p.income : null };
        });
        const result = {
            currencyCode: base,
            start: q.start,
            end: q.end,
            groupId: q.groupId,
            fxApproximate: cur.fxApproximate,
            computedAt: new Date().toISOString(),
            totals: cur.totals,
            accounts,
            months: cur.months,
            expenseCategories: cur.expenseCategories,
            incomeCategories: cur.incomeCategories,
        };
        await this.cache.set(key, result, CACHE_TTL_SEC);
        return result;
    }
};
exports.AllAccountsService = AllAccountsService;
exports.AllAccountsService = AllAccountsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService])
], AllAccountsService);
//# sourceMappingURL=all-accounts.service.js.map