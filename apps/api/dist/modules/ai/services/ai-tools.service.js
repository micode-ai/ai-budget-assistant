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
var AiToolsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiToolsService = void 0;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../../common/cache/cache.service");
const ai_expense_tools_service_1 = require("./ai-expense-tools.service");
const ai_budget_tools_service_1 = require("./ai-budget-tools.service");
const ai_debt_goal_tools_service_1 = require("./ai-debt-goal-tools.service");
const ai_shopping_tools_service_1 = require("./ai-shopping-tools.service");
const ai_undo_tools_service_1 = require("./ai-undo-tools.service");
const ai_help_tools_service_1 = require("./ai-help-tools.service");
const ai_chart_tools_service_1 = require("./ai-chart-tools.service");
const ai_tool_schemas_1 = require("./ai-tool-schemas");
let AiToolsService = AiToolsService_1 = class AiToolsService {
    constructor(cacheService, aiExpenseTools, aiBudgetTools, aiDebtGoalTools, aiShoppingTools, aiUndoTools, aiHelpTools, aiChartTools) {
        this.cacheService = cacheService;
        this.aiExpenseTools = aiExpenseTools;
        this.aiBudgetTools = aiBudgetTools;
        this.aiDebtGoalTools = aiDebtGoalTools;
        this.aiShoppingTools = aiShoppingTools;
        this.aiUndoTools = aiUndoTools;
        this.aiHelpTools = aiHelpTools;
        this.aiChartTools = aiChartTools;
        this.logger = new common_1.Logger(AiToolsService_1.name);
    }
    getToolDefinitions() {
        return ai_tool_schemas_1.AI_TOOL_DEFINITIONS;
    }
    isWriteAction(actionType) {
        return ai_tool_schemas_1.AI_WRITE_ACTION_TYPES.includes(actionType);
    }
    buildToolCacheKey(actionType, accountId, args, baseCurrency) {
        const sortedArgs = Object.keys(args)
            .sort()
            .reduce((acc, k) => { acc[k] = args[k]; return acc; }, {});
        return `chat:${actionType}:${accountId}:${baseCurrency || '-'}:${JSON.stringify(sortedArgs)}`;
    }
    async executeAction(actionType, data, accountId, userId, baseCurrency) {
        try {
            switch (actionType) {
                case 'create_expense':
                    return await this.aiExpenseTools.executeCreateExpense(data, accountId, userId);
                case 'create_income':
                    return await this.aiExpenseTools.executeCreateIncome(data, accountId, userId);
                case 'create_budget':
                    return await this.aiBudgetTools.executeCreateBudget(data, accountId, userId);
                case 'create_category':
                    return await this.aiBudgetTools.executeCreateCategory(data, accountId, userId);
                case 'get_expenses':
                    return await this.aiExpenseTools.executeGetExpenses(data, accountId, baseCurrency);
                case 'get_budget_status':
                    return await this.aiBudgetTools.executeGetBudgetStatus(data, accountId, baseCurrency);
                case 'get_category_breakdown':
                    return await this.aiExpenseTools.executeGetCategoryBreakdown(data, accountId, baseCurrency);
                case 'get_debt_summary':
                    return await this.aiDebtGoalTools.executeGetDebtSummary(accountId);
                case 'record_debt_repayment':
                    return await this.aiDebtGoalTools.executeRecordDebtRepayment(data, accountId, userId);
                case 'create_debt':
                    return await this.aiDebtGoalTools.executeCreateDebt(data, accountId, userId);
                case 'update_goal_balance':
                    return await this.aiDebtGoalTools.executeUpdateGoalBalance(data, accountId, userId);
                case 'check_affordability':
                    return await this.aiDebtGoalTools.executeCheckAffordability(data, accountId, userId, baseCurrency);
                case 'add_to_shopping_list':
                    return await this.aiShoppingTools.executeAddToShoppingList(data, accountId, userId);
                case 'get_inflation_shield':
                    return await this.aiShoppingTools.executeGetInflationShield(accountId, userId, baseCurrency);
                case 'remove_from_shopping_list':
                    return await this.aiShoppingTools.executeRemoveFromShoppingList(data, accountId);
                case 'get_shopping_suggestions':
                    return await this.aiShoppingTools.executeGetShoppingSuggestions(accountId);
                case 'get_deposit_total':
                    return await this.aiExpenseTools.executeGetDepositTotal(data, accountId, baseCurrency);
                case 'get_discount_total':
                    return await this.aiExpenseTools.executeGetDiscountTotal(data, accountId, baseCurrency);
                case 'undo_last_action':
                    return await this.aiUndoTools.executeUndoLastAction(data, accountId);
                case 'search_help':
                    return await this.aiHelpTools.executeSearchHelp(data);
                case 'show_chart':
                    return await this.aiChartTools.executeShowChart(data);
                default:
                    return { actionType, success: false, errorMessage: 'Unknown action type' };
            }
        }
        catch (error) {
            return {
                actionType,
                success: false,
                errorMessage: error instanceof Error ? error.message : 'Action execution failed',
            };
        }
    }
    async executeWithCache(actionType, args, accountId, userId, baseCurrency) {
        if (actionType === 'show_chart') {
            return this.executeAction(actionType, args, accountId, userId, baseCurrency);
        }
        const cacheKey = accountId ? this.buildToolCacheKey(actionType, accountId, args, baseCurrency) : null;
        if (cacheKey) {
            const cached = await this.cacheService.get(cacheKey);
            if (cached) {
                this.logger.log(`[chat] cache hit ${cacheKey}`);
                return cached;
            }
            const result = await this.executeAction(actionType, args, accountId, userId, baseCurrency);
            await this.cacheService.set(cacheKey, result, 600);
            return result;
        }
        return this.executeAction(actionType, args, accountId, userId, baseCurrency);
    }
};
exports.AiToolsService = AiToolsService;
exports.AiToolsService = AiToolsService = AiToolsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [cache_service_1.CacheService,
        ai_expense_tools_service_1.AiExpenseToolsService,
        ai_budget_tools_service_1.AiBudgetToolsService,
        ai_debt_goal_tools_service_1.AiDebtGoalToolsService,
        ai_shopping_tools_service_1.AiShoppingToolsService,
        ai_undo_tools_service_1.AiUndoToolsService,
        ai_help_tools_service_1.AiHelpToolsService,
        ai_chart_tools_service_1.AiChartToolsService])
], AiToolsService);
//# sourceMappingURL=ai-tools.service.js.map