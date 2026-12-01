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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var NetWorthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NetWorthService = void 0;
exports.netWorthCacheKey = netWorthCacheKey;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const wallet_service_1 = require("../wallet/wallet.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const historical_rate_service_1 = require("../currency-exchange/historical-rate.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const fx_1 = require("../../common/utils/fx");
const net_worth_util_1 = require("./net-worth.util");
const CACHE_TTL_SEC = 600;
const MONTHS = 12;
function netWorthCacheKey(userId, base, excluded) {
    return `nw:${userId}:${base}:${[...excluded].sort().join(',')}`;
}
let NetWorthService = NetWorthService_1 = class NetWorthService {
    constructor(prisma, walletService, exchangeRateService, cache, historicalRates) {
        this.prisma = prisma;
        this.walletService = walletService;
        this.exchangeRateService = exchangeRateService;
        this.cache = cache;
        this.historicalRates = historicalRates;
        this.logger = new common_1.Logger(NetWorthService_1.name);
    }
    async getNetWorth(userId, baseCurrency, excluded = []) {
        const key = netWorthCacheKey(userId, baseCurrency, excluded);
        const cached = await this.cache.get(key);
        if (cached)
            return cached;
        const result = await this.compute(userId, baseCurrency, excluded, new Date());
        await this.cache.set(key, result, CACHE_TTL_SEC);
        return result;
    }
    async compute(userId, base, excluded, now) {
        const memberships = await this.prisma.accountMember.findMany({
            where: { userId },
            select: { account: { select: { id: true, name: true, type: true, encryptionTier: true } } },
        });
        const accounts = memberships.map((m) => m.account);
        const excludedSet = new Set(excluded);
        const ids = accounts
            .filter((a) => !excludedSet.has(a.id) && (a.encryptionTier ?? 0) < 2)
            .map((a) => a.id);
        const ends = (0, net_worth_util_1.monthEnds)(now, MONTHS);
        const since = new Date(ends[0].at.getFullYear(), ends[0].at.getMonth(), 1);
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, base);
        const pastMonths = ends.filter((e) => !e.current).map((e) => e.month);
        const monthRates = this.historicalRates && ids.length > 0 ? await this.historicalRates.getMonthEndRates(pastMonths) : {};
        let fxApproximate = false;
        const toBase = (amount, from, month) => {
            if (amount === 0)
                return 0;
            const eur = month ? monthRates[month] : undefined;
            const v = eur ? (0, net_worth_util_1.convertViaEur)(amount, from, base, eur) : (0, fx_1.convertAmount)(amount, from, base, rates);
            if (v === null) {
                fxApproximate = true;
                return 0;
            }
            return v;
        };
        if (ids.length === 0) {
            return {
                currencyCode: base,
                current: (0, net_worth_util_1.withNet)({ cash: 0, investments: 0, owedToMe: 0, debts: 0 }),
                history: ends.map((e) => ({ month: e.month, ...(0, net_worth_util_1.withNet)({ cash: 0, investments: 0, owedToMe: 0, debts: 0 }), approximate: false })),
                accounts: accounts.map((a) => ({
                    id: a.id,
                    name: a.name,
                    type: a.type,
                    included: !excludedSet.has(a.id),
                    encrypted: (a.encryptionTier ?? 0) >= 2,
                    net: null,
                })),
                fxApproximate: false,
                computedAt: now.toISOString(),
            };
        }
        const summaries = await this.walletService.getSummariesForAccounts(userId);
        const balances = [];
        for (const s of summaries.accounts) {
            if (!ids.includes(s.accountId))
                continue;
            for (const b of s.balances)
                balances.push({ accountId: s.accountId, currencyCode: b.currencyCode, balance: b.currentBalance });
        }
        const movements = await this.movementsSince(ids, since);
        const [lent, lentRepay, borrowed, borrowedRepay] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId: { in: ids }, isDebt: true, isDeleted: false },
                select: { id: true, accountId: true, amount: true, currencyCode: true, date: true },
            }),
            this.prisma.income.findMany({
                where: { accountId: { in: ids }, isDebtRepayment: true, isDeleted: false, relatedDebtExpenseId: { not: null } },
                select: { relatedDebtExpenseId: true, amount: true, date: true },
            }),
            this.prisma.income.findMany({
                where: { accountId: { in: ids }, isDebt: true, isDeleted: false },
                select: { id: true, accountId: true, amount: true, currencyCode: true, date: true },
            }),
            this.prisma.expense.findMany({
                where: { accountId: { in: ids }, isDebtRepayment: true, isDeleted: false, relatedDebtIncomeId: { not: null } },
                select: { relatedDebtIncomeId: true, amount: true, date: true },
            }),
        ]);
        const asDebt = (r) => ({
            id: r.id,
            accountId: r.accountId,
            amount: Number(r.amount),
            currencyCode: r.currencyCode,
            date: new Date(r.date),
        });
        const lentRows = lent.map(asDebt);
        const borrowedRows = borrowed.map(asDebt);
        const lentRepayRows = lentRepay.map((r) => ({ debtId: r.relatedDebtExpenseId, amount: Number(r.amount), date: new Date(r.date) }));
        const borrowedRepayRows = borrowedRepay.map((r) => ({ debtId: r.relatedDebtIncomeId, amount: Number(r.amount), date: new Date(r.date) }));
        const holdings = await this.prisma.portfolioHolding.findMany({
            where: { accountId: { in: ids }, isDeleted: false },
            select: {
                id: true,
                accountId: true,
                assetId: true,
                quantity: true,
                averageCostBasis: true,
                createdAt: true,
                asset: { select: { currentPrice: true, priceCurrency: true } },
            },
        });
        const [trades, prices] = holdings.length
            ? await Promise.all([
                this.prisma.investmentTransaction.findMany({
                    where: { holdingId: { in: holdings.map((h) => h.id) }, isDeleted: false },
                    select: { holdingId: true, type: true, quantity: true, date: true },
                }),
                this.prisma.assetPriceHistory.findMany({
                    where: {
                        assetId: { in: [...new Set(holdings.map((h) => h.assetId))] },
                        date: { gte: new Date(since.getFullYear(), since.getMonth(), since.getDate() - 14) },
                    },
                    select: { assetId: true, date: true, closePrice: true },
                    orderBy: { date: 'asc' },
                }),
            ])
            : [[], []];
        const tradesByHolding = new Map();
        for (const t of trades) {
            const list = tradesByHolding.get(t.holdingId) ?? [];
            list.push({ type: t.type, quantity: Number(t.quantity), date: new Date(t.date) });
            tradesByHolding.set(t.holdingId, list);
        }
        const pricesByAsset = new Map();
        for (const p of prices) {
            const list = pricesByAsset.get(p.assetId) ?? [];
            list.push({ date: new Date(p.date), close: Number(p.closePrice) });
            pricesByAsset.set(p.assetId, list);
        }
        const partsAt = (at, month, onlyAccount) => {
            const inScope = (accountId) => !onlyAccount || accountId === onlyAccount;
            let approximate = false;
            let cash = 0;
            for (const b of balances) {
                if (!inScope(b.accountId))
                    continue;
                const later = month
                    ? movements
                        .filter((m) => m.accountId === b.accountId && m.currencyCode === b.currencyCode && m.at > at)
                        .reduce((s, m) => s + m.amount, 0)
                    : 0;
                cash += toBase(b.balance - later, b.currencyCode, month);
            }
            let investments = 0;
            for (const h of holdings) {
                if (!inScope(h.accountId))
                    continue;
                const currency = h.asset.priceCurrency || 'USD';
                if (!month) {
                    const price = h.asset.currentPrice != null ? Number(h.asset.currentPrice) : Number(h.averageCostBasis);
                    if (h.asset.currentPrice == null)
                        approximate = true;
                    investments += toBase(Number(h.quantity) * price, currency, null);
                    continue;
                }
                const qty = (0, net_worth_util_1.quantityAt)({ quantity: Number(h.quantity), createdAt: new Date(h.createdAt) }, tradesByHolding.get(h.id) ?? [], at);
                if (qty <= 0)
                    continue;
                let price = (0, net_worth_util_1.closeOnOrBefore)(pricesByAsset.get(h.assetId) ?? [], at);
                if (price === null) {
                    price = Number(h.averageCostBasis);
                    approximate = true;
                }
                investments += toBase(qty * price, currency, month);
            }
            const sumDebts = (rows, repay) => {
                let total = 0;
                for (const [currency, amount] of (0, net_worth_util_1.debtRemainingAt)(rows.filter((r) => inScope(r.accountId)), repay, at)) {
                    total += toBase(amount, currency, month);
                }
                return total;
            };
            return {
                parts: (0, net_worth_util_1.withNet)({
                    cash,
                    investments,
                    owedToMe: sumDebts(lentRows, lentRepayRows),
                    debts: sumDebts(borrowedRows, borrowedRepayRows),
                }),
                approximate,
            };
        };
        const current = partsAt(now, null);
        const history = ends.map((e) => {
            const p = e.current ? current : partsAt(e.at, e.month);
            return { month: e.month, ...p.parts, approximate: p.approximate };
        });
        return {
            currencyCode: base,
            current: current.parts,
            history,
            accounts: accounts.map((a) => {
                const encrypted = (a.encryptionTier ?? 0) >= 2;
                const included = !excludedSet.has(a.id);
                return {
                    id: a.id,
                    name: a.name,
                    type: a.type,
                    included,
                    encrypted,
                    net: !encrypted && included ? partsAt(now, null, a.id).parts.net : null,
                };
            }),
            fxApproximate,
            computedAt: now.toISOString(),
        };
    }
    async movementsSince(ids, since) {
        const dateFrom = { gte: since };
        const [incomes, expenses, exchanges, transfersOut, transfersIn, adjustments] = await Promise.all([
            this.prisma.income.findMany({
                where: { accountId: { in: ids }, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: dateFrom },
                select: { accountId: true, currencyCode: true, amount: true, date: true },
            }),
            this.prisma.expense.findMany({
                where: { accountId: { in: ids }, isDeleted: false, isPlanned: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: dateFrom },
                select: { accountId: true, currencyCode: true, amount: true, date: true },
            }),
            this.prisma.currencyExchange.findMany({
                where: { accountId: { in: ids }, isDeleted: false, date: dateFrom },
                select: { accountId: true, fromCurrency: true, fromAmount: true, toCurrency: true, toAmount: true, date: true },
            }),
            this.prisma.accountTransfer.findMany({
                where: { fromAccountId: { in: ids }, isDeleted: false, date: dateFrom },
                select: { fromAccountId: true, fromCurrency: true, fromAmount: true, date: true },
            }),
            this.prisma.accountTransfer.findMany({
                where: { toAccountId: { in: ids }, isDeleted: false, countAsIncome: false, date: dateFrom },
                select: { toAccountId: true, toCurrency: true, toAmount: true, date: true },
            }),
            this.prisma.walletAdjustment.findMany({
                where: { accountId: { in: ids }, isDeleted: false, createdAt: dateFrom },
                select: { accountId: true, currencyCode: true, delta: true, createdAt: true },
            }),
        ]);
        const day = (d) => new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        const out = [];
        for (const r of incomes)
            out.push({ accountId: r.accountId, currencyCode: r.currencyCode, amount: Number(r.amount), at: day(r.date) });
        for (const r of expenses)
            out.push({ accountId: r.accountId, currencyCode: r.currencyCode, amount: -Number(r.amount), at: day(r.date) });
        for (const r of exchanges) {
            out.push({ accountId: r.accountId, currencyCode: r.fromCurrency, amount: -Number(r.fromAmount), at: day(r.date) });
            out.push({ accountId: r.accountId, currencyCode: r.toCurrency, amount: Number(r.toAmount), at: day(r.date) });
        }
        for (const r of transfersOut)
            out.push({ accountId: r.fromAccountId, currencyCode: r.fromCurrency, amount: -Number(r.fromAmount), at: day(r.date) });
        for (const r of transfersIn)
            out.push({ accountId: r.toAccountId, currencyCode: r.toCurrency, amount: Number(r.toAmount), at: day(r.date) });
        for (const r of adjustments)
            out.push({ accountId: r.accountId, currencyCode: r.currencyCode, amount: Number(r.delta), at: new Date(r.createdAt) });
        this.logger.debug(`[net-worth] ${out.length} movements since ${since.toISOString()}`);
        return out;
    }
};
exports.NetWorthService = NetWorthService;
exports.NetWorthService = NetWorthService = NetWorthService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        wallet_service_1.WalletService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService,
        historical_rate_service_1.HistoricalRateService])
], NetWorthService);
//# sourceMappingURL=net-worth.service.js.map