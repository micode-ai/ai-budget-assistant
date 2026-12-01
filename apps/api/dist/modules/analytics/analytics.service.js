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
exports.AnalyticsService = void 0;
exports.computeVsAverageFromTotals = computeVsAverageFromTotals;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const refund_netting_1 = require("../../common/utils/refund-netting");
const timezone_1 = require("../../common/utils/timezone");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const app_locale_1 = require("../../common/utils/app-locale");
const fx_1 = require("../../common/utils/fx");
const deposit_summary_1 = require("../ai/utils/deposit-summary");
const discount_summary_1 = require("../ai/utils/discount-summary");
const DEPOSIT_ROW_LIMIT = 5000;
const DISCOUNT_ROW_LIMIT = 5000;
const formatIsoDate = (date) => date.toISOString().slice(0, 10);
function emptySavingsResponse(kind, baseCurrency, period, encryptionRestricted) {
    return {
        kind,
        encryptionRestricted,
        total: 0,
        receiptCount: 0,
        byMerchant: [],
        recent: [],
        totalsByCurrency: {},
        baseCurrency,
        fxConverted: false,
        fxApproximate: false,
        unconvertedCount: 0,
        truncated: false,
        period,
    };
}
function computeVsAverageFromTotals(currentTotal, monthlyTotals) {
    const hasData = monthlyTotals.some((t) => t > 0);
    if (!hasData)
        return 0;
    const rollingAverage = monthlyTotals.reduce((s, t) => s + t, 0) / monthlyTotals.length;
    if (rollingAverage === 0)
        return currentTotal > 0 ? 100 : 0;
    return Math.round(((currentTotal - rollingAverage) / rollingAverage) * 10000) / 100;
}
let AnalyticsService = class AnalyticsService {
    constructor(prisma, cache, exchangeRateService) {
        this.prisma = prisma;
        this.cache = cache;
        this.exchangeRateService = exchangeRateService;
    }
    async getMonthlyTotal(accountId, year, month) {
        const monthKey = `${year}-${String(month).padStart(2, '0')}`;
        const cacheKey = `analytics:trailing-avg:${accountId}:${monthKey}`;
        const cached = await this.cache.get(cacheKey);
        if (cached !== null)
            return cached;
        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 1);
        const agg = await this.prisma.expense.aggregate({
            where: { accountId, date: { gte: start, lt: end }, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE },
            _sum: { amount: true },
        });
        const total = Number(agg._sum?.amount || 0);
        await this.cache.set(cacheKey, total, 3600);
        return total;
    }
    async computeVsAverage(accountId, startDate, currentTotal, months = 3) {
        const monthlyTotals = [];
        for (let i = 1; i <= months; i++) {
            const d = new Date(startDate.getFullYear(), startDate.getMonth() - i, 1);
            const total = await this.getMonthlyTotal(accountId, d.getFullYear(), d.getMonth() + 1);
            monthlyTotals.push(total);
        }
        return computeVsAverageFromTotals(currentTotal, monthlyTotals);
    }
    async isFullEncryption(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        return (account?.encryptionTier ?? 0) >= 2;
    }
    encryptionRestrictedSummary(startDate, endDate) {
        return {
            encryptionRestricted: true,
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString(),
            },
            totalIncome: 0,
            totalExpenses: 0,
            totalDiscountSavings: 0,
            netSavings: 0,
            expensesByCategory: [],
            expensesByCurrency: [],
            topExpenses: [],
            trends: { vsLastPeriod: 0, vsAverage: 0 },
        };
    }
    async getSummary(accountId, startDate, endDate) {
        if (await this.isFullEncryption(accountId)) {
            return this.encryptionRestrictedSummary(startDate, endDate);
        }
        const incomeAgg = await this.prisma.income.aggregate({
            where: {
                accountId,
                date: { gte: startDate, lte: endDate },
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                ...refund_netting_1.EXCLUDE_REFUND_INCOME,
            },
            _sum: { amount: true },
        });
        const totalIncome = Number(incomeAgg._sum?.amount || 0);
        const expenses = await this.prisma.expense.findMany({
            where: {
                accountId,
                date: { gte: startDate, lte: endDate },
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            },
            include: {
                category: true,
                categorySplits: { where: { isDeleted: false }, include: { category: true } },
            },
            orderBy: { amount: 'desc' },
        });
        const refunds = await (0, refund_netting_1.loadRefundsInRange)(this.prisma, accountId, { gte: startDate, lte: endDate });
        const grossExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const totalDiscountSavings = expenses.reduce((sum, e) => sum + Number(e.discountAmount || 0), 0);
        const currencyTotals = new Map();
        for (const expense of expenses) {
            const currency = expense.currencyCode || 'USD';
            const current = currencyTotals.get(currency) || { total: 0, count: 0 };
            currencyTotals.set(currency, {
                total: current.total + Number(expense.amount),
                count: current.count + 1,
            });
        }
        const refundsByCurrency = new Map();
        for (const r of refunds) {
            const cur = r.currencyCode || 'USD';
            refundsByCurrency.set(cur, (refundsByCurrency.get(cur) || 0) + (0, refund_netting_1.sumRefunds)([r]));
        }
        const expensesByCurrency = Array.from(currencyTotals.entries()).map(([currencyCode, data]) => ({
            currencyCode,
            totalExpenses: Math.max(0, data.total - (refundsByCurrency.get(currencyCode) || 0)),
            transactionCount: data.count,
        }));
        const categoryMap = new Map();
        for (const expense of expenses) {
            if (expense.categorySplits && expense.categorySplits.length > 0) {
                for (const split of expense.categorySplits) {
                    const catId = split.categoryId;
                    const catName = split.category?.name || 'Uncategorized';
                    const current = categoryMap.get(catId) || { amount: 0, count: 0, name: catName };
                    categoryMap.set(catId, {
                        amount: current.amount + Number(split.amount),
                        count: current.count + 1,
                        name: catName,
                    });
                }
            }
            else {
                const categoryId = expense.categoryId || 'uncategorized';
                const categoryName = expense.category?.name || 'Uncategorized';
                const current = categoryMap.get(categoryId) || { amount: 0, count: 0, name: categoryName };
                categoryMap.set(categoryId, {
                    amount: current.amount + Number(expense.amount),
                    count: current.count + 1,
                    name: categoryName,
                });
            }
        }
        let appliedRefund = 0;
        for (const refund of refunds) {
            for (const part of (0, refund_netting_1.attributeRefund)(refund)) {
                const key = part.categoryId || 'uncategorized';
                const cur = categoryMap.get(key);
                if (!cur)
                    continue;
                const reduced = Math.min(cur.amount, part.amount);
                cur.amount -= reduced;
                appliedRefund += reduced;
            }
        }
        const totalExpenses = Math.max(0, grossExpenses - appliedRefund);
        const expensesByCategory = Array.from(categoryMap.entries())
            .map(([categoryId, data]) => ({
            categoryId,
            categoryName: data.name,
            amount: data.amount,
            percentage: totalExpenses > 0 ? (data.amount / totalExpenses) * 100 : 0,
            count: data.count,
        }))
            .sort((a, b) => b.amount - a.amount);
        const topExpenses = expenses.slice(0, 10).map((e) => ({
            id: e.id,
            description: e.description,
            amount: Number(e.amount),
            date: e.date.toISOString(),
            categoryName: e.category?.name || 'Uncategorized',
        }));
        const periodLength = endDate.getTime() - startDate.getTime();
        const previousStartDate = new Date(startDate.getTime() - periodLength);
        const previousEndDate = startDate;
        const previousExpenses = await this.prisma.expense.aggregate({
            where: {
                accountId,
                date: { gte: previousStartDate, lt: previousEndDate },
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            },
            _sum: { amount: true },
        });
        const previousTotal = Number(previousExpenses._sum?.amount || 0);
        const vsLastPeriod = previousTotal > 0 ? ((totalExpenses - previousTotal) / previousTotal) * 100 : 0;
        const vsAverage = await this.computeVsAverage(accountId, startDate, totalExpenses);
        return {
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString(),
            },
            totalIncome,
            totalExpenses,
            totalDiscountSavings,
            netSavings: totalIncome - totalExpenses,
            expensesByCategory,
            expensesByCurrency,
            topExpenses,
            trends: {
                vsLastPeriod,
                vsAverage,
            },
        };
    }
    async getItemBreakdown(accountId, startDate, endDate) {
        if (await this.isFullEncryption(accountId)) {
            return { encryptionRestricted: true, data: [] };
        }
        const expenses = await this.prisma.expense.findMany({
            where: {
                accountId,
                date: { gte: startDate, lte: endDate },
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                source: 'ocr',
            },
            include: {
                items: { where: { isDeleted: false } },
            },
        });
        const itemMap = new Map();
        for (const expense of expenses) {
            for (const item of expense.items) {
                if (!item.description)
                    continue;
                const key = item.description.toLowerCase().trim();
                const existing = itemMap.get(key) || { totalSpent: 0, count: 0 };
                itemMap.set(key, {
                    totalSpent: existing.totalSpent + Number(item.totalPrice),
                    count: existing.count + Number(item.quantity || 1),
                });
            }
        }
        return Array.from(itemMap.entries())
            .map(([description, data]) => ({
            description,
            totalSpent: data.totalSpent,
            count: data.count,
            avgPrice: data.count > 0 ? data.totalSpent / data.count : 0,
        }))
            .sort((a, b) => b.totalSpent - a.totalSpent)
            .slice(0, 50);
    }
    async getTrends(accountId, startDate, endDate) {
        if (await this.isFullEncryption(accountId)) {
            return { encryptionRestricted: true, data: [] };
        }
        const expenses = await this.prisma.expense.findMany({
            where: {
                accountId,
                date: { gte: startDate, lte: endDate },
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            },
            orderBy: { date: 'asc' },
        });
        const dailyTotals = new Map();
        for (const expense of expenses) {
            const dateKey = expense.date.toISOString().split('T')[0];
            dailyTotals.set(dateKey, (dailyTotals.get(dateKey) || 0) + Number(expense.amount));
        }
        return Array.from(dailyTotals.entries()).map(([date, amount]) => ({
            date,
            amount,
        }));
    }
    async getDrillDown(accountId, level, startDate, endDate, parentId, currencyCode, locale, timezone) {
        const effectiveLocale = locale && /^[a-z]{2}$/i.test(locale) ? (0, app_locale_1.toIntlLocale)(locale.toLowerCase()) : locale || 'en-US';
        if (await this.isFullEncryption(accountId)) {
            return {
                encryptionRestricted: true,
                chart: { chartType: 'bar', title: 'Encryption restricted', data: [], drillDown: { enabled: false, currentLevel: level } },
                breadcrumb: [],
            };
        }
        const currencyFilter = currencyCode ? { currencyCode } : {};
        if (level === 'year') {
            const expenses = await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: startDate, lte: endDate },
                    ...currencyFilter,
                },
                orderBy: { date: 'asc' },
            });
            const monthlyTotals = new Map();
            for (const expense of expenses) {
                const monthKey = `${expense.date.getFullYear()}-${String(expense.date.getMonth() + 1).padStart(2, '0')}`;
                monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + Number(expense.amount));
            }
            const data = Array.from(monthlyTotals.entries()).map(([key, value]) => {
                const month = parseInt(key.split('-')[1]) - 1;
                const label = new Intl.DateTimeFormat(effectiveLocale, { month: 'short' }).format(new Date(2000, month));
                return { label, value, id: key };
            });
            const chart = {
                chartType: 'bar',
                title: 'Monthly Spending',
                data,
                drillDown: { enabled: true, currentLevel: 'year', nextLevel: 'month' },
                formatting: { currencyCode, showValues: true },
            };
            const breadcrumb = [{ level: 'year', label: `${(0, timezone_1.calendarPartsInTimezone)(startDate, timezone).year}` }];
            return { chart, breadcrumb };
        }
        if (level === 'month') {
            const expenses = await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: startDate, lte: endDate },
                    ...currencyFilter,
                },
                orderBy: { date: 'asc' },
            });
            const weeklyTotals = new Map();
            for (const expense of expenses) {
                const dayOfMonth = expense.date.getDate();
                const weekNum = Math.ceil(dayOfMonth / 7);
                weeklyTotals.set(weekNum, (weeklyTotals.get(weekNum) || 0) + Number(expense.amount));
            }
            const data = Array.from(weeklyTotals.entries())
                .sort(([a], [b]) => a - b)
                .map(([week, value]) => ({
                label: `Week ${week}`,
                value,
                id: String(week),
            }));
            const monthLabel = (0, timezone_1.formatInTimezone)(startDate, timezone, effectiveLocale, { month: 'long' });
            const chart = {
                chartType: 'bar',
                title: `${monthLabel} Spending`,
                data,
                drillDown: { enabled: true, currentLevel: 'month', nextLevel: 'week', parentId },
                formatting: { currencyCode, showValues: true },
            };
            const breadcrumb = [
                { level: 'year', label: `${(0, timezone_1.calendarPartsInTimezone)(startDate, timezone).year}` },
                { level: 'month', label: monthLabel, id: parentId },
            ];
            return { chart, breadcrumb };
        }
        if (level === 'week') {
            const expenses = await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: startDate, lte: endDate },
                    ...currencyFilter,
                },
                orderBy: { date: 'asc' },
            });
            const dailyTotals = new Map();
            for (const expense of expenses) {
                const dateKey = expense.date.toISOString().split('T')[0];
                dailyTotals.set(dateKey, (dailyTotals.get(dateKey) || 0) + Number(expense.amount));
            }
            const dayFormatter = new Intl.DateTimeFormat(effectiveLocale, { weekday: 'short', timeZone: timezone || 'UTC' });
            const data = Array.from(dailyTotals.entries())
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([dateKey, value]) => {
                const d = new Date(dateKey + 'T12:00:00Z');
                return { label: dayFormatter.format(d), value, id: dateKey };
            });
            const chart = {
                chartType: 'bar',
                title: 'Daily Spending',
                data,
                drillDown: { enabled: true, currentLevel: 'week', nextLevel: 'day', parentId },
                formatting: { currencyCode, showValues: true },
            };
            const breadcrumb = [
                { level: 'year', label: `${(0, timezone_1.calendarPartsInTimezone)(startDate, timezone).year}` },
                { level: 'month', label: (0, timezone_1.formatInTimezone)(startDate, timezone, effectiveLocale, { month: 'long' }), id: (0, timezone_1.yearMonthIdInTimezone)(startDate, timezone) },
                { level: 'week', label: `Week ${parentId || ''}`, id: parentId },
            ];
            return { chart, breadcrumb };
        }
        if (level === 'day' || level === 'transactions') {
            const expenses = await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: { gte: startDate, lte: endDate },
                    ...currencyFilter,
                },
                include: { category: true },
                orderBy: { amount: 'desc' },
            });
            const transactions = expenses.map((e) => ({
                id: e.id,
                description: e.description || 'No description',
                amount: Number(e.amount),
                date: e.date.toISOString(),
                categoryName: e.category?.name || 'Uncategorized',
                currencyCode: e.currencyCode,
            }));
            const data = transactions.slice(0, 10).map((t) => ({
                label: t.description.substring(0, 15),
                value: t.amount,
                id: t.id,
            }));
            const chart = {
                chartType: 'bar',
                title: `Transactions`,
                data,
                drillDown: { enabled: false, currentLevel: 'day' },
                formatting: { currencyCode, showValues: true },
            };
            const dateLabel = (0, timezone_1.formatInTimezone)(startDate, timezone, effectiveLocale, { month: 'short', day: 'numeric' });
            const breadcrumb = [
                { level: 'year', label: `${(0, timezone_1.calendarPartsInTimezone)(startDate, timezone).year}` },
                { level: 'month', label: (0, timezone_1.formatInTimezone)(startDate, timezone, effectiveLocale, { month: 'long' }), id: (0, timezone_1.yearMonthIdInTimezone)(startDate, timezone) },
                { level: 'day', label: dateLabel, id: parentId },
            ];
            return { chart, transactions, breadcrumb };
        }
        return {
            chart: { chartType: 'bar', title: 'No data', data: [], drillDown: { enabled: false, currentLevel: level } },
            breadcrumb: [],
        };
    }
    async getTagBreakdown(accountId, startDate, endDate) {
        if (await this.isFullEncryption(accountId)) {
            return { encryptionRestricted: true, data: [] };
        }
        const expenseTags = await this.prisma.expenseTag.findMany({
            where: {
                isDeleted: false,
                expense: {
                    accountId,
                    date: { gte: startDate, lte: endDate },
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                },
            },
            include: {
                tag: true,
                expense: { select: { amount: true, currencyCode: true } },
            },
        });
        const tagMap = new Map();
        for (const et of expenseTags) {
            if (!et.tag)
                continue;
            const current = tagMap.get(et.tag.id) || {
                tagId: et.tag.id,
                tagName: et.tag.name,
                color: et.tag.color,
                amount: 0,
                count: 0,
            };
            current.amount += Number(et.expense.amount);
            current.count++;
            tagMap.set(et.tag.id, current);
        }
        const total = Array.from(tagMap.values()).reduce((sum, t) => sum + t.amount, 0);
        return Array.from(tagMap.values())
            .map(t => ({ ...t, percentage: total > 0 ? (t.amount / total) * 100 : 0 }))
            .sort((a, b) => b.amount - a.amount);
    }
    async getDepositRows(accountId, startDate, endDate) {
        if (await this.isFullEncryption(accountId)) {
            return { encryptionRestricted: true, rows: [], truncated: false };
        }
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                date: { gte: startDate, lte: endDate },
                depositAmount: { gt: 0 },
            },
            select: {
                id: true,
                date: true,
                merchant: true,
                description: true,
                depositAmount: true,
                currencyCode: true,
            },
            orderBy: { date: 'desc' },
            take: DEPOSIT_ROW_LIMIT + 1,
        });
        return {
            rows: rows.slice(0, DEPOSIT_ROW_LIMIT),
            truncated: rows.length > DEPOSIT_ROW_LIMIT,
        };
    }
    async getDepositSummary(accountId, baseCurrency, startDate, endDate) {
        const result = await this.getDepositRows(accountId, startDate, endDate);
        const period = { startDate: formatIsoDate(startDate), endDate: formatIsoDate(endDate) };
        if ('encryptionRestricted' in result && result.encryptionRestricted) {
            return emptySavingsResponse('deposit', baseCurrency, period, true);
        }
        const rates = this.exchangeRateService
            ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency)
            : null;
        let fxConverted = false;
        const convert = (amount, from) => {
            if (!from || from === baseCurrency)
                return amount;
            if (!rates)
                return null;
            const converted = (0, fx_1.convertAmount)(amount, from, baseCurrency, rates);
            if (converted == null)
                return null;
            fxConverted = true;
            return converted;
        };
        const summary = (0, deposit_summary_1.summariseDeposits)(result.rows, convert);
        return {
            kind: 'deposit',
            encryptionRestricted: false,
            total: summary.total,
            receiptCount: summary.receiptCount,
            byMerchant: summary.byMerchant,
            recent: summary.recent,
            totalsByCurrency: summary.totalsByCurrency,
            baseCurrency,
            fxConverted,
            fxApproximate: summary.unconvertedCount > 0,
            unconvertedCount: summary.unconvertedCount,
            truncated: result.truncated,
            period,
        };
    }
    async getDiscountRows(accountId, startDate, endDate) {
        if (await this.isFullEncryption(accountId)) {
            return { encryptionRestricted: true, rows: [], truncated: false };
        }
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                date: { gte: startDate, lte: endDate },
                discountAmount: { gt: 0 },
            },
            select: {
                id: true,
                date: true,
                merchant: true,
                description: true,
                discountAmount: true,
                currencyCode: true,
            },
            orderBy: { date: 'desc' },
            take: DISCOUNT_ROW_LIMIT + 1,
        });
        return {
            rows: rows.slice(0, DISCOUNT_ROW_LIMIT),
            truncated: rows.length > DISCOUNT_ROW_LIMIT,
        };
    }
    async getDiscountSummary(accountId, baseCurrency, startDate, endDate) {
        const result = await this.getDiscountRows(accountId, startDate, endDate);
        const period = { startDate: formatIsoDate(startDate), endDate: formatIsoDate(endDate) };
        if ('encryptionRestricted' in result && result.encryptionRestricted) {
            return emptySavingsResponse('discount', baseCurrency, period, true);
        }
        const rates = this.exchangeRateService
            ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency)
            : null;
        let fxConverted = false;
        const convert = (amount, from) => {
            if (!from || from === baseCurrency)
                return amount;
            if (!rates)
                return null;
            const converted = (0, fx_1.convertAmount)(amount, from, baseCurrency, rates);
            if (converted == null)
                return null;
            fxConverted = true;
            return converted;
        };
        const summary = (0, discount_summary_1.summariseDiscounts)(result.rows, convert);
        return {
            kind: 'discount',
            encryptionRestricted: false,
            total: summary.total,
            receiptCount: summary.receiptCount,
            byMerchant: summary.byMerchant,
            recent: summary.recent,
            totalsByCurrency: summary.totalsByCurrency,
            baseCurrency,
            fxConverted,
            fxApproximate: summary.unconvertedCount > 0,
            unconvertedCount: summary.unconvertedCount,
            truncated: result.truncated,
            period,
        };
    }
    async getProjectBreakdown(accountId) {
        if (await this.isFullEncryption(accountId)) {
            return { encryptionRestricted: true, data: [] };
        }
        const projects = await this.prisma.project.findMany({
            where: { accountId, isDeleted: false },
            include: {
                projectExpenses: {
                    where: { isDeleted: false, expense: { ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE } },
                    include: { expense: { select: { amount: true, currencyCode: true } } },
                },
                projectIncomes: {
                    where: { isDeleted: false, income: { ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE } },
                    include: { income: { select: { amount: true } } },
                },
            },
        });
        return projects.map((p) => ({
            projectId: p.id,
            projectName: p.name,
            color: p.color,
            totalExpenses: p.projectExpenses.reduce((sum, pe) => sum + Number(pe.expense.amount), 0),
            totalIncome: p.projectIncomes.reduce((sum, pi) => sum + Number(pi.income.amount), 0),
            expenseCount: p.projectExpenses.length,
            budget: p.budget ? Number(p.budget) : null,
            isArchived: p.isArchived,
        }));
    }
};
exports.AnalyticsService = AnalyticsService;
exports.AnalyticsService = AnalyticsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        exchange_rate_service_1.ExchangeRateService])
], AnalyticsService);
//# sourceMappingURL=analytics.service.js.map