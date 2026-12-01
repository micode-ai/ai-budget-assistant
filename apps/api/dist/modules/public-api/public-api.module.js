"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicApiModule = void 0;
const common_1 = require("@nestjs/common");
const admin_module_1 = require("../admin/admin.module");
const budgets_module_1 = require("../budgets/budgets.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const expenses_module_1 = require("../expenses/expenses.module");
const incomes_module_1 = require("../incomes/incomes.module");
const public_analytics_controller_1 = require("./controllers/public-analytics.controller");
const public_account_controller_1 = require("./controllers/public-account.controller");
const public_accounts_controller_1 = require("./controllers/public-accounts.controller");
const public_budgets_controller_1 = require("./controllers/public-budgets.controller");
const public_categories_controller_1 = require("./controllers/public-categories.controller");
const public_expenses_controller_1 = require("./controllers/public-expenses.controller");
const public_incomes_controller_1 = require("./controllers/public-incomes.controller");
const public_api_exception_filter_1 = require("./filters/public-api-exception.filter");
const public_api_auth_guard_1 = require("./guards/public-api-auth.guard");
const public_api_authorizer_service_1 = require("./public-api-authorizer.service");
const public_write_guard_1 = require("./guards/public-write.guard");
const public_analytics_service_1 = require("./public-analytics.service");
const public_api_rate_limit_service_1 = require("./public-api-rate-limit.service");
const public_expense_write_adapter_1 = require("./public-expense-write.adapter");
const public_budget_write_adapter_1 = require("./public-budget-write.adapter");
const public_income_write_adapter_1 = require("./public-income-write.adapter");
let PublicApiModule = class PublicApiModule {
};
exports.PublicApiModule = PublicApiModule;
exports.PublicApiModule = PublicApiModule = __decorate([
    (0, common_1.Module)({
        imports: [admin_module_1.AdminModule, expenses_module_1.ExpensesModule, incomes_module_1.IncomesModule, budgets_module_1.BudgetsModule, currency_exchange_module_1.CurrencyExchangeModule],
        controllers: [public_account_controller_1.PublicAccountController, public_accounts_controller_1.PublicAccountsController, public_budgets_controller_1.PublicBudgetsController, public_categories_controller_1.PublicCategoriesController, public_expenses_controller_1.PublicExpensesController, public_incomes_controller_1.PublicIncomesController, public_analytics_controller_1.PublicAnalyticsController],
        providers: [public_api_auth_guard_1.PublicApiAuthGuard, public_api_authorizer_service_1.PublicApiAuthorizer, public_api_rate_limit_service_1.PublicApiRateLimitService, public_api_exception_filter_1.PublicApiExceptionFilter, public_write_guard_1.PublicWriteGuard, public_expense_write_adapter_1.PublicExpenseWriteAdapter, public_income_write_adapter_1.PublicIncomeWriteAdapter, public_budget_write_adapter_1.PublicBudgetWriteAdapter, public_analytics_service_1.PublicAnalyticsService],
        exports: [public_api_auth_guard_1.PublicApiAuthGuard, public_api_authorizer_service_1.PublicApiAuthorizer, public_api_rate_limit_service_1.PublicApiRateLimitService, public_api_exception_filter_1.PublicApiExceptionFilter, public_write_guard_1.PublicWriteGuard, public_analytics_service_1.PublicAnalyticsService],
    })
], PublicApiModule);
//# sourceMappingURL=public-api.module.js.map