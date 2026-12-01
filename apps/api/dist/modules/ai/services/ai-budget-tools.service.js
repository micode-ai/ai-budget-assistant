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
var AiBudgetToolsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiBudgetToolsService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const budgets_service_1 = require("../../budgets/budgets.service");
const categories_service_1 = require("../../categories/categories.service");
const exchange_rate_service_1 = require("../../currency-exchange/exchange-rate.service");
const fx_1 = require("../../../common/utils/fx");
function allocationNames(b) {
    return (b.categoryAllocations ?? [])
        .map((a) => a.category?.name)
        .filter((n) => !!n);
}
let AiBudgetToolsService = AiBudgetToolsService_1 = class AiBudgetToolsService {
    constructor(budgetsService, categoriesService, exchangeRateService) {
        this.budgetsService = budgetsService;
        this.categoriesService = categoriesService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(AiBudgetToolsService_1.name);
    }
    async getRatesSafe(base) {
        if (!base)
            return null;
        return (0, fx_1.getRatesSafe)(this.exchangeRateService, base);
    }
    async executeCreateBudget(data, accountId, userId) {
        const amount = Number(data.amount);
        let categories;
        if (data.categoryName) {
            const all = await this.categoriesService.findAll(accountId);
            const wanted = String(data.categoryName).trim().toLowerCase();
            const match = all.find((c) => c.name.toLowerCase() === wanted);
            if (!match) {
                return {
                    actionType: 'create_budget',
                    success: false,
                    errorMessage: `Category "${String(data.categoryName)}" not found`,
                };
            }
            categories = [{ categoryId: match.id, amount }];
        }
        const dto = {
            localId: (0, crypto_1.randomUUID)(),
            name: String(data.name),
            amount,
            currencyCode: String(data.currencyCode),
            period: String(data.period),
            startDate: String(data.startDate),
            endDate: data.endDate ? String(data.endDate) : undefined,
            categories,
        };
        const budget = await this.budgetsService.create(accountId, userId, dto);
        if (!budget) {
            return { actionType: 'create_budget', success: false, errorMessage: 'Failed to create budget' };
        }
        return {
            actionType: 'create_budget',
            success: true,
            data: {
                id: budget.id,
                name: budget.name,
                amount: Number(budget.amount),
                currencyCode: budget.currencyCode,
                period: budget.period,
            },
        };
    }
    async executeCreateCategory(data, accountId, userId) {
        const name = String(data.name).trim();
        const type = String(data.type);
        if (name.length === 0 || name.length > 50) {
            return { actionType: 'create_category', success: false, errorMessage: 'Category name must be 1-50 characters' };
        }
        try {
            const category = await this.categoriesService.create(accountId, userId, { name, type });
            return {
                actionType: 'create_category',
                success: true,
                data: {
                    id: category.id,
                    name: category.name,
                    type: category.type,
                },
            };
        }
        catch (error) {
            if (error?.code === 'P2002') {
                return { actionType: 'create_category', success: false, errorMessage: `Category "${name}" already exists` };
            }
            throw error;
        }
    }
    async executeGetBudgetStatus(data, accountId, baseCurrency) {
        const budgets = await this.budgetsService.findAll(accountId, { isActive: true });
        let targetBudgets = Array.isArray(budgets) ? budgets : [];
        if (data.budgetName) {
            const name = String(data.budgetName).toLowerCase();
            targetBudgets = targetBudgets.filter((b) => b.name.toLowerCase().includes(name));
        }
        if (data.categoryName) {
            const catName = String(data.categoryName).toLowerCase();
            targetBudgets = targetBudgets.filter((b) => allocationNames(b).some((n) => n.toLowerCase().includes(catName)));
        }
        const rates = await this.getRatesSafe(baseCurrency);
        let fxConverted = false;
        const conv = (val, from) => {
            if (baseCurrency && rates) {
                const c = (0, fx_1.convertAmount)(val, from || baseCurrency, baseCurrency, rates);
                if (c != null) {
                    fxConverted = true;
                    return { value: c, currency: baseCurrency };
                }
            }
            return { value: val, currency: from };
        };
        const anchorDay = await this.budgetsService.getAccountAnchorDay(accountId);
        const progressList = await Promise.all(targetBudgets.map(async (b) => {
            const cur = b.currencyCode;
            try {
                const progress = await this.budgetsService.getProgress(accountId, b.id, anchorDay);
                return {
                    name: b.name,
                    amount: conv(Number(b.amount), cur).value,
                    currencyCode: conv(Number(b.amount), cur).currency,
                    period: b.period,
                    categories: allocationNames(b),
                    spent: conv(progress.spent, cur).value,
                    remaining: conv(progress.remaining, cur).value,
                    overBy: conv(progress.overBy, cur).value,
                    percentageUsed: progress.percentageUsed,
                    isOverBudget: progress.isOverBudget,
                    daysRemaining: progress.daysRemaining,
                };
            }
            catch {
                return {
                    name: b.name,
                    amount: conv(Number(b.amount), cur).value,
                    currencyCode: conv(Number(b.amount), cur).currency,
                    period: b.period,
                    error: 'Could not calculate progress',
                };
            }
        }));
        return {
            actionType: 'get_budget_status',
            success: true,
            data: {
                budgets: progressList,
                count: progressList.length,
                ...(fxConverted ? { baseCurrency, fxConverted: true, fxApproximate: true } : {}),
            },
        };
    }
};
exports.AiBudgetToolsService = AiBudgetToolsService;
exports.AiBudgetToolsService = AiBudgetToolsService = AiBudgetToolsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [budgets_service_1.BudgetsService,
        categories_service_1.CategoriesService,
        exchange_rate_service_1.ExchangeRateService])
], AiBudgetToolsService);
//# sourceMappingURL=ai-budget-tools.service.js.map