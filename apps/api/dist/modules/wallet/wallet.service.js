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
var WalletService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const timezone_1 = require("../../common/utils/timezone");
const expense_filters_1 = require("../../common/utils/expense-filters");
const wallet_balance_util_1 = require("./wallet-balance.util");
const wallet_currencies_1 = require("../../common/utils/wallet-currencies");
const wallet_currency_service_1 = require("./wallet-currency.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
let WalletService = WalletService_1 = class WalletService {
    constructor(prisma, walletCurrency) {
        this.prisma = prisma;
        this.walletCurrency = walletCurrency;
        this.logger = new common_1.Logger(WalletService_1.name);
    }
    async isBalanceUnset(accountId) {
        const [setRows, adjustments] = await Promise.all([
            this.prisma.walletBalance.count({ where: { accountId, isDeleted: false, NOT: { initialAmount: 0 } } }),
            this.prisma.walletAdjustment.count({ where: { accountId, isDeleted: false } }),
        ]);
        return setRows === 0 && adjustments === 0;
    }
    async setBalance(accountId, userId, dto) {
        return this.prisma.walletBalance.upsert({
            where: {
                accountId_currencyCode: {
                    accountId,
                    currencyCode: dto.currencyCode,
                },
            },
            update: {
                initialAmount: dto.initialAmount,
                isDeleted: false,
                syncVersion: { increment: 1 },
            },
            create: {
                accountId,
                userId,
                clientId: dto.localId ?? (0, crypto_1.randomUUID)(),
                currencyCode: dto.currencyCode,
                initialAmount: dto.initialAmount,
            },
        });
    }
    async findAll(accountId) {
        return this.prisma.walletBalance.findMany({
            where: { accountId, isDeleted: false },
            orderBy: { currencyCode: 'asc' },
        });
    }
    async remove(accountId, currencyCode) {
        const balance = await this.prisma.walletBalance.findUnique({
            where: {
                accountId_currencyCode: { accountId, currencyCode },
            },
        });
        if (!balance || balance.isDeleted) {
            throw new common_1.NotFoundException('Wallet balance not found');
        }
        await this.prisma.walletBalance.update({
            where: { id: balance.id },
            data: {
                isDeleted: true,
                syncVersion: { increment: 1 },
            },
        });
        return { success: true };
    }
    async getSummary(accountId, userId) {
        const walletBalances = await this.prisma.walletBalance.findMany({
            where: { accountId },
        });
        const incomeTotals = await this.prisma.income.groupBy({
            by: ['currencyCode'],
            where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE },
            _sum: { amount: true },
        });
        const expenseTotals = await this.prisma.expense.groupBy({
            by: ['currencyCode'],
            where: { accountId, isDeleted: false, isPlanned: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE },
            _sum: { amount: true },
        });
        const exchangeOut = await this.prisma.currencyExchange.groupBy({
            by: ['fromCurrency'],
            where: { accountId, isDeleted: false },
            _sum: { fromAmount: true },
        });
        const exchangeIn = await this.prisma.currencyExchange.groupBy({
            by: ['toCurrency'],
            where: { accountId, isDeleted: false },
            _sum: { toAmount: true },
        });
        const transfersOut = await this.prisma.accountTransfer.groupBy({
            by: ['fromCurrency'],
            where: { fromAccountId: accountId, isDeleted: false },
            _sum: { fromAmount: true },
        });
        const transfersIn = await this.prisma.accountTransfer.groupBy({
            by: ['toCurrency'],
            where: { toAccountId: accountId, isDeleted: false, countAsIncome: false },
            _sum: { toAmount: true },
        });
        const adjustmentTotals = await this.prisma.walletAdjustment.groupBy({
            by: ['currencyCode'],
            where: { accountId, isDeleted: false },
            _sum: { delta: true },
        });
        const adjustmentMap = new Map();
        for (const a of adjustmentTotals) {
            adjustmentMap.set(a.currencyCode, Number(a._sum.delta || 0));
        }
        const incomeMap = new Map();
        for (const i of incomeTotals) {
            incomeMap.set(i.currencyCode, Number(i._sum.amount || 0));
        }
        const expenseMap = new Map();
        for (const e of expenseTotals) {
            expenseMap.set(e.currencyCode, Number(e._sum.amount || 0));
        }
        const exchangeOutMap = new Map();
        for (const e of exchangeOut) {
            exchangeOutMap.set(e.fromCurrency, Number(e._sum.fromAmount || 0));
        }
        const exchangeInMap = new Map();
        for (const e of exchangeIn) {
            exchangeInMap.set(e.toCurrency, Number(e._sum.toAmount || 0));
        }
        const transferOutMap = new Map();
        for (const t of transfersOut) {
            transferOutMap.set(t.fromCurrency, Number(t._sum.fromAmount || 0));
        }
        const transferInMap = new Map();
        for (const t of transfersIn) {
            transferInMap.set(t.toCurrency, Number(t._sum.toAmount || 0));
        }
        const resolved = (0, wallet_currencies_1.resolveWalletCurrencies)(walletBalances.map((wb) => ({
            currencyCode: wb.currencyCode,
            isDeleted: wb.isDeleted,
            initialAmount: Number(wb.initialAmount),
        })), [
            ...incomeMap.keys(),
            ...expenseMap.keys(),
            ...exchangeInMap.keys(),
            ...exchangeOutMap.keys(),
            ...transferInMap.keys(),
            ...transferOutMap.keys(),
            ...adjustmentMap.keys(),
        ]);
        this.persistDerivedCurrencies(accountId, userId, resolved);
        const balances = resolved.map((r) => (0, wallet_balance_util_1.buildWalletBalanceRow)(r.currencyCode, r.initialAmount, {
            totalIncomes: incomeMap.get(r.currencyCode) || 0,
            totalExpenses: expenseMap.get(r.currencyCode) || 0,
            totalExchangedIn: exchangeInMap.get(r.currencyCode) || 0,
            totalExchangedOut: exchangeOutMap.get(r.currencyCode) || 0,
            totalTransferredIn: transferInMap.get(r.currencyCode) || 0,
            totalTransferredOut: transferOutMap.get(r.currencyCode) || 0,
            totalAdjustments: adjustmentMap.get(r.currencyCode) || 0,
        }));
        return { balances };
    }
    async createAdjustment(accountId, userId, dto) {
        const currencyCode = dto.currencyCode.toUpperCase();
        const { balances } = await this.getSummary(accountId, userId);
        const row = balances.find((b) => b.currencyCode === currencyCode);
        if (!row) {
            throw new common_1.BadRequestException('Unknown wallet currency for this account');
        }
        const balanceBefore = Math.round(row.currentBalance * 100) / 100;
        const balanceAfter = Math.round(dto.actualBalance * 100) / 100;
        const delta = Math.round((balanceAfter - balanceBefore) * 100) / 100;
        const adjustment = delta === 0
            ? null
            : await this.prisma.walletAdjustment.create({
                data: { accountId, userId, currencyCode, delta, balanceBefore, balanceAfter },
            });
        return {
            adjustment: adjustment ? this.toAdjustmentResponse(adjustment) : null,
            untrackedThisMonth: await this.untrackedThisMonth(accountId, currencyCode),
        };
    }
    async listAdjustments(accountId) {
        const rows = await this.prisma.walletAdjustment.findMany({
            where: { accountId, isDeleted: false },
            orderBy: { createdAt: 'desc' },
        });
        return rows.map((r) => this.toAdjustmentResponse(r));
    }
    async untrackedThisMonth(accountId, currencyCode) {
        const now = new Date();
        const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const agg = await this.prisma.walletAdjustment.aggregate({
            where: {
                accountId,
                currencyCode,
                isDeleted: false,
                delta: { lt: 0 },
                createdAt: { gte: monthStart },
            },
            _sum: { delta: true },
        });
        return Math.abs(Number(agg._sum.delta || 0));
    }
    toAdjustmentResponse(r) {
        return {
            id: r.id,
            accountId: r.accountId,
            currencyCode: r.currencyCode,
            delta: Number(r.delta),
            balanceBefore: Number(r.balanceBefore),
            balanceAfter: Number(r.balanceAfter),
            createdAt: r.createdAt.toISOString(),
        };
    }
    persistDerivedCurrencies(accountId, userId, resolved) {
        const derived = resolved.filter((r) => r.derived).map((r) => r.currencyCode);
        if (derived.length === 0)
            return;
        void this.walletCurrency
            ?.ensureCurrencies(accountId, userId, derived)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'WalletService.ensureCurrencies'));
    }
    async getSummariesForAccounts(userId) {
        const memberships = await this.prisma.accountMember.findMany({
            where: { userId },
            select: { accountId: true },
        });
        const accountIds = memberships.map((m) => m.accountId);
        if (accountIds.length === 0)
            return { accounts: [] };
        const [walletBalances, incomeTotals, expenseTotals, exchangeOut, exchangeIn, transfersOut, transfersIn, adjustments,] = await Promise.all([
            this.prisma.walletBalance.findMany({
                where: { accountId: { in: accountIds } },
            }),
            this.prisma.income.groupBy({
                by: ['accountId', 'currencyCode'],
                where: { accountId: { in: accountIds }, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE },
                _sum: { amount: true },
            }),
            this.prisma.expense.groupBy({
                by: ['accountId', 'currencyCode'],
                where: { accountId: { in: accountIds }, isDeleted: false, isPlanned: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE },
                _sum: { amount: true },
            }),
            this.prisma.currencyExchange.groupBy({
                by: ['accountId', 'fromCurrency'],
                where: { accountId: { in: accountIds }, isDeleted: false },
                _sum: { fromAmount: true },
            }),
            this.prisma.currencyExchange.groupBy({
                by: ['accountId', 'toCurrency'],
                where: { accountId: { in: accountIds }, isDeleted: false },
                _sum: { toAmount: true },
            }),
            this.prisma.accountTransfer.groupBy({
                by: ['fromAccountId', 'fromCurrency'],
                where: { fromAccountId: { in: accountIds }, isDeleted: false },
                _sum: { fromAmount: true },
            }),
            this.prisma.accountTransfer.groupBy({
                by: ['toAccountId', 'toCurrency'],
                where: { toAccountId: { in: accountIds }, isDeleted: false, countAsIncome: false },
                _sum: { toAmount: true },
            }),
            this.prisma.walletAdjustment.groupBy({
                by: ['accountId', 'currencyCode'],
                where: { accountId: { in: accountIds }, isDeleted: false },
                _sum: { delta: true },
            }),
        ]);
        const movementsByAccount = new Map();
        const toMap = (rows, accountOf, currencyOf, amountOf) => {
            const map = new Map();
            for (const row of rows) {
                const accountId = accountOf(row);
                const currencyCode = currencyOf(row);
                map.set((0, wallet_balance_util_1.accountCurrencyKey)(accountId, currencyCode), Number(amountOf(row) || 0));
                const seen = movementsByAccount.get(accountId) ?? new Set();
                seen.add(currencyCode);
                movementsByAccount.set(accountId, seen);
            }
            return map;
        };
        const incomeMap = toMap(incomeTotals, (r) => r.accountId, (r) => r.currencyCode, (r) => r._sum.amount);
        const expenseMap = toMap(expenseTotals, (r) => r.accountId, (r) => r.currencyCode, (r) => r._sum.amount);
        const exchangeOutMap = toMap(exchangeOut, (r) => r.accountId, (r) => r.fromCurrency, (r) => r._sum.fromAmount);
        const exchangeInMap = toMap(exchangeIn, (r) => r.accountId, (r) => r.toCurrency, (r) => r._sum.toAmount);
        const transferOutMap = toMap(transfersOut, (r) => r.fromAccountId, (r) => r.fromCurrency, (r) => r._sum.fromAmount);
        const transferInMap = toMap(transfersIn, (r) => r.toAccountId, (r) => r.toCurrency, (r) => r._sum.toAmount);
        const adjustmentMap = toMap(adjustments, (r) => r.accountId, (r) => r.currencyCode, (r) => r._sum.delta);
        const rowsByAccount = new Map();
        for (const wb of walletBalances) {
            const rows = rowsByAccount.get(wb.accountId) ?? [];
            rows.push({
                currencyCode: wb.currencyCode,
                isDeleted: wb.isDeleted,
                initialAmount: Number(wb.initialAmount),
            });
            rowsByAccount.set(wb.accountId, rows);
        }
        const byAccount = new Map();
        for (const accountId of accountIds) {
            const resolved = (0, wallet_currencies_1.resolveWalletCurrencies)(rowsByAccount.get(accountId) ?? [], movementsByAccount.get(accountId) ?? []);
            this.persistDerivedCurrencies(accountId, userId, resolved);
            byAccount.set(accountId, resolved.map((r) => {
                const key = (0, wallet_balance_util_1.accountCurrencyKey)(accountId, r.currencyCode);
                return (0, wallet_balance_util_1.buildWalletBalanceRow)(r.currencyCode, r.initialAmount, {
                    totalIncomes: incomeMap.get(key) || 0,
                    totalExpenses: expenseMap.get(key) || 0,
                    totalExchangedIn: exchangeInMap.get(key) || 0,
                    totalExchangedOut: exchangeOutMap.get(key) || 0,
                    totalTransferredIn: transferInMap.get(key) || 0,
                    totalTransferredOut: transferOutMap.get(key) || 0,
                    totalAdjustments: adjustmentMap.get(key) || 0,
                });
            }));
        }
        return {
            accounts: accountIds.map((accountId) => ({
                accountId,
                balances: byAccount.get(accountId) ?? [],
            })),
        };
    }
    async getBalanceHistory(accountId, days) {
        const cappedDays = Math.min(Math.max(1, days), 90);
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - cappedDays);
        startDate.setHours(0, 0, 0, 0);
        const [currentSummary, incomes, expenses, exchanges, transfersOut, transfersIn] = await Promise.all([
            this.getSummary(accountId),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: startDate, lte: today } },
                select: { date: true, amount: true, currencyCode: true },
            }),
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, isPlanned: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: startDate, lte: today } },
                select: { date: true, amount: true, currencyCode: true },
            }),
            this.prisma.currencyExchange.findMany({
                where: { accountId, isDeleted: false, date: { gte: startDate, lte: today } },
                select: { date: true, fromAmount: true, toAmount: true, fromCurrency: true, toCurrency: true },
            }),
            this.prisma.accountTransfer.findMany({
                where: { fromAccountId: accountId, isDeleted: false, date: { gte: startDate, lte: today } },
                select: { date: true, fromAmount: true, fromCurrency: true },
            }),
            this.prisma.accountTransfer.findMany({
                where: { toAccountId: accountId, isDeleted: false, countAsIncome: false, date: { gte: startDate, lte: today } },
                select: { date: true, toAmount: true, toCurrency: true },
            }),
        ]);
        const currentBalances = {};
        const currencies = [];
        for (const s of currentSummary.balances) {
            currentBalances[s.currencyCode] = s.currentBalance;
            currencies.push(s.currencyCode);
        }
        if (currencies.length === 0) {
            return { points: [], currencies: [] };
        }
        const dailyDeltas = new Map();
        const addDelta = (date, currency, delta) => {
            const dateStr = date.toISOString().split('T')[0];
            if (!dailyDeltas.has(dateStr))
                dailyDeltas.set(dateStr, new Map());
            const dayMap = dailyDeltas.get(dateStr);
            dayMap.set(currency, (dayMap.get(currency) ?? 0) + delta);
        };
        for (const r of incomes)
            addDelta(r.date, r.currencyCode, Number(r.amount));
        for (const r of expenses)
            addDelta(r.date, r.currencyCode, -Number(r.amount));
        for (const r of exchanges) {
            addDelta(r.date, r.fromCurrency, -Number(r.fromAmount));
            addDelta(r.date, r.toCurrency, Number(r.toAmount));
        }
        for (const r of transfersOut)
            addDelta(r.date, r.fromCurrency, -Number(r.fromAmount));
        for (const r of transfersIn)
            addDelta(r.date, r.toCurrency, Number(r.toAmount));
        const rangeDelta = {};
        for (const dayMap of dailyDeltas.values()) {
            for (const [currency, delta] of dayMap) {
                rangeDelta[currency] = (rangeDelta[currency] ?? 0) + delta;
            }
        }
        const running = {};
        for (const currency of currencies) {
            running[currency] = (currentBalances[currency] ?? 0) - (rangeDelta[currency] ?? 0);
        }
        const points = [];
        for (let i = 0; i <= cappedDays; i++) {
            const d = new Date(startDate);
            d.setDate(d.getDate() + i);
            const dateStr = d.toISOString().split('T')[0];
            const dayMap = dailyDeltas.get(dateStr);
            if (dayMap) {
                for (const [currency, delta] of dayMap) {
                    running[currency] = (running[currency] ?? 0) + delta;
                }
            }
            points.push({ date: dateStr, balances: { ...running } });
        }
        return { points, currencies };
    }
    async getMonthlyBalanceHistory(accountId, months, timezone) {
        const cappedMonths = Math.min(Math.max(1, months), 12);
        const { year: curYear, month: curMonth } = (0, timezone_1.calendarPartsInTimezone)(new Date(), timezone);
        const start = new Date(Date.UTC(curYear, curMonth - 1 - (cappedMonths - 1), 1, 0, 0, 0, 0));
        const end = new Date(Date.UTC(curYear, curMonth, 0, 23, 59, 59, 999));
        const [incomes, expenses, exchanges, transfersOut, transfersIn, adjustmentRows] = await Promise.all([
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: start, lte: end } },
                select: { date: true, amount: true, currencyCode: true },
            }),
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, isPlanned: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: start, lte: end } },
                select: { date: true, amount: true, currencyCode: true },
            }),
            this.prisma.currencyExchange.findMany({
                where: { accountId, isDeleted: false, date: { gte: start, lte: end } },
                select: { date: true, fromAmount: true, toAmount: true, fromCurrency: true, toCurrency: true },
            }),
            this.prisma.accountTransfer.findMany({
                where: { fromAccountId: accountId, isDeleted: false, date: { gte: start, lte: end } },
                select: { date: true, fromAmount: true, fromCurrency: true },
            }),
            this.prisma.accountTransfer.findMany({
                where: { toAccountId: accountId, isDeleted: false, countAsIncome: false, date: { gte: start, lte: end } },
                select: { date: true, toAmount: true, toCurrency: true },
            }),
            this.prisma.walletAdjustment.findMany({
                where: { accountId, isDeleted: false, createdAt: { gte: start, lte: end } },
                select: { createdAt: true, delta: true, currencyCode: true },
            }),
        ]);
        const monthKey = (date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
        const monthMap = new Map();
        const currencySet = new Set();
        const add = (date, currency, delta) => {
            const key = monthKey(new Date(date));
            if (!monthMap.has(key))
                monthMap.set(key, new Map());
            const m = monthMap.get(key);
            m.set(currency, (m.get(currency) ?? 0) + delta);
            currencySet.add(currency);
        };
        for (const r of incomes)
            add(r.date, r.currencyCode, Number(r.amount));
        for (const r of expenses)
            add(r.date, r.currencyCode, -Number(r.amount));
        for (const r of exchanges) {
            add(r.date, r.fromCurrency, -Number(r.fromAmount));
            add(r.date, r.toCurrency, Number(r.toAmount));
        }
        for (const r of transfersOut)
            add(r.date, r.fromCurrency, -Number(r.fromAmount));
        for (const r of transfersIn)
            add(r.date, r.toCurrency, Number(r.toAmount));
        const adjustmentMonthMap = new Map();
        for (const r of adjustmentRows) {
            const delta = Number(r.delta);
            add(r.createdAt, r.currencyCode, delta);
            const key = monthKey(new Date(r.createdAt));
            const bucket = adjustmentMonthMap.get(key) ?? {};
            bucket[r.currencyCode] = (bucket[r.currencyCode] ?? 0) + delta;
            adjustmentMonthMap.set(key, bucket);
        }
        const result = [];
        for (let i = 0; i < cappedMonths; i++) {
            const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
            const key = monthKey(d);
            const m = monthMap.get(key);
            const deltas = {};
            if (m)
                for (const [c, v] of m)
                    deltas[c] = v;
            result.push({ month: key, deltas, adjustments: adjustmentMonthMap.get(key) ?? {} });
        }
        return { months: result, currencies: Array.from(currencySet) };
    }
};
exports.WalletService = WalletService;
exports.WalletService = WalletService = WalletService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        wallet_currency_service_1.WalletCurrencyService])
], WalletService);
//# sourceMappingURL=wallet.service.js.map