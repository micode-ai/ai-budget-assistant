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
var AiExpenseToolsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiExpenseToolsService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const expenses_service_1 = require("../../expenses/expenses.service");
const incomes_service_1 = require("../../incomes/incomes.service");
const categories_service_1 = require("../../categories/categories.service");
const analytics_service_1 = require("../../analytics/analytics.service");
const exchange_rate_service_1 = require("../../currency-exchange/exchange-rate.service");
const category_attribution_1 = require("../../../common/utils/category-attribution");
const semantic_filter_1 = require("../utils/semantic-filter");
const deposit_summary_1 = require("../utils/deposit-summary");
const discount_summary_1 = require("../utils/discount-summary");
const fx_1 = require("../../../common/utils/fx");
const SEARCH_UNIT_LIMIT = 1500;
const ALL_TIME_START = '2000-01-01';
const PAGE_SIZE = 500;
const CATEGORY_SCAN_PAGES = 10;
let AiExpenseToolsService = AiExpenseToolsService_1 = class AiExpenseToolsService {
    constructor(expensesService, incomesService, categoriesService, analyticsService, exchangeRateService) {
        this.expensesService = expensesService;
        this.incomesService = incomesService;
        this.categoriesService = categoriesService;
        this.analyticsService = analyticsService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(AiExpenseToolsService_1.name);
    }
    async getRatesSafe(base) {
        if (!base)
            return null;
        return (0, fx_1.getRatesSafe)(this.exchangeRateService, base);
    }
    async executeCreateExpense(data, accountId, userId) {
        const dto = {
            localId: (0, crypto_1.randomUUID)(),
            amount: Number(data.amount),
            currencyCode: String(data.currencyCode),
            description: String(data.description || ''),
            categoryId: data.categoryName ? String(data.categoryName) : undefined,
            date: String(data.date || new Date().toISOString().split('T')[0]),
            source: 'manual',
        };
        const { expense } = await this.expensesService.create(accountId, userId, dto);
        if (!expense) {
            return { actionType: 'create_expense', success: false, errorMessage: 'Failed to create expense' };
        }
        return {
            actionType: 'create_expense',
            success: true,
            data: {
                id: expense.id,
                amount: Number(expense.amount),
                currencyCode: expense.currencyCode,
                description: expense.description,
                category: expense.category?.name,
                date: expense.date,
            },
        };
    }
    async executeCreateIncome(data, accountId, userId) {
        const dto = {
            localId: (0, crypto_1.randomUUID)(),
            amount: Number(data.amount),
            currencyCode: String(data.currencyCode),
            description: String(data.description || ''),
            categoryId: data.categoryName ? String(data.categoryName) : undefined,
            date: String(data.date || new Date().toISOString().split('T')[0]),
        };
        const income = await this.incomesService.create(accountId, userId, dto);
        if (!income) {
            return { actionType: 'create_income', success: false, errorMessage: 'Failed to create income' };
        }
        return {
            actionType: 'create_income',
            success: true,
            data: {
                id: income.id,
                amount: Number(income.amount),
                currencyCode: income.currencyCode,
                description: income.description,
                date: income.date,
            },
        };
    }
    async executeGetExpenses(data, accountId, baseCurrency) {
        let categoryFilterId;
        if (data.categoryName) {
            const categories = await this.categoriesService.findAll(accountId);
            const match = categories.find((c) => c.name.toLowerCase() === String(data.categoryName).toLowerCase());
            if (match)
                categoryFilterId = match.id;
        }
        const hasKeyword = !!data.descriptionKeyword;
        const todayIso = new Date().toISOString().slice(0, 10);
        const endDate = data.endDate ? String(data.endDate) : todayIso;
        const startDate = data.startDate
            ? String(data.startDate)
            : hasKeyword || categoryFilterId
                ? ALL_TIME_START
                : `${todayIso.slice(0, 7)}-01`;
        const filters = {
            startDate,
            endDate,
            limit: PAGE_SIZE,
        };
        const result = await this.expensesService.findAll(accountId, filters);
        const expenses = Array.isArray(result.data) ? [...result.data] : [];
        const pagination = result.pagination;
        if (categoryFilterId) {
            const totalPages = pagination?.totalPages ?? 1;
            const lastPage = Math.min(totalPages, CATEGORY_SCAN_PAGES);
            for (let page = 2; page <= lastPage; page++) {
                const next = await this.expensesService.findAll(accountId, { ...filters, page });
                if (!Array.isArray(next.data) || next.data.length === 0)
                    break;
                expenses.push(...next.data);
            }
            if (totalPages > CATEGORY_SCAN_PAGES) {
                this.logger.warn(`[chat] get_expenses category filter: scan cap ${CATEGORY_SCAN_PAGES * PAGE_SIZE} reached before filtering, older matches may be missing`);
            }
        }
        const round2 = (value) => Math.round(value * 100) / 100;
        const rows = expenses
            .map((e) => {
            const attribution = (0, category_attribution_1.attributeToCategories)(e);
            if (!categoryFilterId) {
                return { e, attribution, amount: Number(e.amount), categoryName: e.category?.name };
            }
            const mine = attribution.filter((a) => a.categoryId === categoryFilterId);
            if (mine.length === 0)
                return null;
            return {
                e,
                attribution: mine,
                amount: round2(mine.reduce((sum, a) => sum + a.amount, 0)),
                categoryName: mine[0].categoryName,
            };
        })
            .filter((row) => row !== null);
        const rawList = rows.map(({ e, amount, categoryName }) => ({
            id: e.id,
            amount,
            currencyCode: e.currencyCode,
            description: e.description,
            merchant: e.merchant,
            category: categoryName,
            date: e.date,
            items: Array.isArray(e.items)
                ? e.items.map((it) => ({
                    id: it.id,
                    description: it.description,
                    canonicalName: it.canonicalName,
                    totalPrice: Number(it.totalPrice),
                }))
                : [],
        }));
        const rates = await this.getRatesSafe(baseCurrency);
        let fxConverted = false;
        const convert = (amount, from) => {
            if (baseCurrency && rates) {
                const conv = (0, fx_1.convertAmount)(amount, from || baseCurrency, baseCurrency, rates);
                if (conv != null) {
                    fxConverted = true;
                    return { amount: conv, currencyCode: baseCurrency };
                }
            }
            return { amount, currencyCode: from || 'USD' };
        };
        const expenseList = rawList.map((e) => {
            const c = convert(e.amount, e.currencyCode);
            return c.currencyCode === baseCurrency && baseCurrency
                ? { ...e, amount: c.amount, currencyCode: c.currencyCode, originalAmount: e.amount, originalCurrencyCode: e.currencyCode }
                : e;
        });
        let matchedUnits = null;
        if (hasKeyword) {
            const units = (0, semantic_filter_1.buildSearchUnits)(rawList, convert);
            if (units.length > SEARCH_UNIT_LIMIT) {
                this.logger.warn(`[chat] get_expenses keyword search: ${units.length} units exceeds cap ${SEARCH_UNIT_LIMIT}, truncating (newest first)`);
            }
            matchedUnits = units.slice(0, SEARCH_UNIT_LIMIT);
        }
        const totalsByCurrency = {};
        const categoryBreakdown = new Map();
        for (const row of rows) {
            const from = row.e.currencyCode;
            const paid = convert(row.amount, from);
            totalsByCurrency[paid.currencyCode] = round2((totalsByCurrency[paid.currencyCode] || 0) + paid.amount);
            for (const share of row.attribution) {
                const converted = convert(share.amount, from);
                const key = `${share.categoryName}|${converted.currencyCode}`;
                const entry = categoryBreakdown.get(key)
                    || { name: share.categoryName, amount: 0, count: 0, currency: converted.currencyCode };
                entry.amount += converted.amount;
                entry.count += 1;
                categoryBreakdown.set(key, entry);
            }
        }
        const categoryTotals = Array.from(categoryBreakdown.values())
            .map((val) => ({
            category: val.name,
            amount: round2(val.amount),
            count: val.count,
            currencyCode: val.currency,
        }))
            .sort((a, b) => b.amount - a.amount);
        const actualCount = categoryFilterId ? rows.length : (pagination?.total ?? rows.length);
        return {
            actionType: 'get_expenses',
            success: true,
            data: {
                recentExpenses: expenseList.slice(0, 20),
                ...(hasKeyword && matchedUnits
                    ? {
                        matchedExpenses: matchedUnits,
                        matchedByKeyword: String(data.descriptionKeyword),
                    }
                    : {}),
                categoryTotals,
                totalsByCurrency,
                count: actualCount,
                startDate,
                endDate,
                ...(fxConverted ? { baseCurrency, fxConverted: true, fxApproximate: true } : {}),
            },
        };
    }
    async executeGetCategoryBreakdown(data, accountId, baseCurrency) {
        const result = await this.expensesService.findAll(accountId, {
            startDate: String(data.startDate),
            endDate: String(data.endDate),
            limit: 1000,
        });
        const expenses = Array.isArray(result.data) ? result.data : [];
        const rates = await this.getRatesSafe(baseCurrency);
        let fxConverted = false;
        const conv = (val, from) => {
            if (baseCurrency && rates) {
                const c = (0, fx_1.convertAmount)(val, from, baseCurrency, rates);
                if (c != null) {
                    fxConverted = true;
                    return c;
                }
            }
            return val;
        };
        const catMap = new Map();
        const totalsByCurrency = {};
        let total = 0;
        for (const e of expenses) {
            const raw = Number(e.amount);
            const from = e.currencyCode || baseCurrency || 'USD';
            const value = conv(raw, from);
            totalsByCurrency[from] = Math.round(((totalsByCurrency[from] || 0) + raw) * 100) / 100;
            total += value;
            const addToCategory = (categoryId, categoryName, amount) => {
                const entry = catMap.get(categoryName) || { categoryId, categoryName, amount: 0, count: 0 };
                entry.amount += amount;
                entry.count += 1;
                catMap.set(categoryName, entry);
            };
            for (const share of (0, category_attribution_1.attributeToCategories)(e)) {
                addToCategory(share.categoryId, share.categoryName, conv(share.amount, from));
            }
        }
        const outCurrency = fxConverted ? baseCurrency : undefined;
        const categories = Array.from(catMap.values())
            .map((c) => ({
            categoryId: c.categoryId,
            categoryName: c.categoryName,
            amount: Math.round(c.amount * 100) / 100,
            percentage: total > 0 ? Math.round((c.amount / total) * 1000) / 10 : 0,
            count: c.count,
            currencyCode: outCurrency,
        }))
            .sort((a, b) => b.amount - a.amount);
        return {
            actionType: 'get_category_breakdown',
            success: true,
            data: {
                categories,
                totalExpenses: Math.round(total * 100) / 100,
                expensesByCurrency: totalsByCurrency,
                period: { startDate: data.startDate, endDate: data.endDate },
                ...(fxConverted ? { baseCurrency, fxConverted: true, fxApproximate: true } : {}),
            },
        };
    }
    async executeGetDepositTotal(data, accountId, baseCurrency) {
        const todayIso = new Date().toISOString().slice(0, 10);
        const startDate = data.startDate ? String(data.startDate) : ALL_TIME_START;
        const endDate = data.endDate ? String(data.endDate) : todayIso;
        const result = await this.analyticsService.getDepositRows(accountId, new Date(startDate), new Date(endDate));
        if ('encryptionRestricted' in result && result.encryptionRestricted) {
            return {
                actionType: 'get_deposit_total',
                success: true,
                data: { encryptionRestricted: true, period: { startDate, endDate } },
            };
        }
        const rates = await this.getRatesSafe(baseCurrency);
        let fxConverted = false;
        const convert = (amount, from) => {
            if (!baseCurrency || !from || from === baseCurrency)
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
            actionType: 'get_deposit_total',
            success: true,
            data: {
                total: summary.total,
                receiptCount: summary.receiptCount,
                byMerchant: summary.byMerchant,
                recent: summary.recent,
                depositsByCurrency: summary.totalsByCurrency,
                period: { startDate, endDate },
                ...(baseCurrency ? { baseCurrency } : {}),
                ...(fxConverted ? { fxConverted: true } : {}),
                ...(summary.unconvertedCount > 0 ? { fxApproximate: true, unconvertedCount: summary.unconvertedCount } : {}),
                ...(result.truncated ? { truncated: true } : {}),
            },
        };
    }
    async executeGetDiscountTotal(data, accountId, baseCurrency) {
        const todayIso = new Date().toISOString().slice(0, 10);
        const startDate = data.startDate ? String(data.startDate) : ALL_TIME_START;
        const endDate = data.endDate ? String(data.endDate) : todayIso;
        const result = await this.analyticsService.getDiscountRows(accountId, new Date(startDate), new Date(endDate));
        if ('encryptionRestricted' in result && result.encryptionRestricted) {
            return {
                actionType: 'get_discount_total',
                success: true,
                data: { encryptionRestricted: true, period: { startDate, endDate } },
            };
        }
        const rates = await this.getRatesSafe(baseCurrency);
        let fxConverted = false;
        const convert = (amount, from) => {
            if (!baseCurrency || !from || from === baseCurrency)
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
            actionType: 'get_discount_total',
            success: true,
            data: {
                total: summary.total,
                receiptCount: summary.receiptCount,
                byMerchant: summary.byMerchant,
                recent: summary.recent,
                discountsByCurrency: summary.totalsByCurrency,
                period: { startDate, endDate },
                ...(baseCurrency ? { baseCurrency } : {}),
                ...(fxConverted ? { fxConverted: true } : {}),
                ...(summary.unconvertedCount > 0 ? { fxApproximate: true, unconvertedCount: summary.unconvertedCount } : {}),
                ...(result.truncated ? { truncated: true } : {}),
            },
        };
    }
};
exports.AiExpenseToolsService = AiExpenseToolsService;
exports.AiExpenseToolsService = AiExpenseToolsService = AiExpenseToolsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [expenses_service_1.ExpensesService,
        incomes_service_1.IncomesService,
        categories_service_1.CategoriesService,
        analytics_service_1.AnalyticsService,
        exchange_rate_service_1.ExchangeRateService])
], AiExpenseToolsService);
//# sourceMappingURL=ai-expense-tools.service.js.map