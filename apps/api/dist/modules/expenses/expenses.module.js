"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpensesModule = void 0;
const receipt_duplicate_service_1 = require("./receipt-duplicate.service");
const common_1 = require("@nestjs/common");
const expenses_controller_1 = require("./expenses.controller");
const expenses_service_1 = require("./expenses.service");
const expense_bulk_service_1 = require("./expense-bulk.service");
const expense_cross_account_service_1 = require("./expense-cross-account.service");
const expense_created_hooks_service_1 = require("./expense-created-hooks.service");
const expense_recurring_cron_1 = require("./expense-recurring.cron");
const budgets_module_1 = require("../budgets/budgets.module");
const gamification_module_1 = require("../gamification/gamification.module");
const anomaly_module_1 = require("../anomaly/anomaly.module");
const merchant_rules_module_1 = require("../merchant-rules/merchant-rules.module");
const family_feed_module_1 = require("../family-feed/family-feed.module");
const community_price_module_1 = require("../community-prices/community-price.module");
const inflation_shield_tracking_module_1 = require("../insights/inflation-shield-tracking.module");
const receipt_split_module_1 = require("../receipt-split/receipt-split.module");
const wallet_currency_module_1 = require("../wallet/wallet-currency.module");
const group_budget_mirror_module_1 = require("../groups/group-budget-mirror.module");
const transaction_revisions_module_1 = require("../transaction-revisions/transaction-revisions.module");
let ExpensesModule = class ExpensesModule {
};
exports.ExpensesModule = ExpensesModule;
exports.ExpensesModule = ExpensesModule = __decorate([
    (0, common_1.Module)({
        imports: [transaction_revisions_module_1.TransactionRevisionsModule, wallet_currency_module_1.WalletCurrencyModule, budgets_module_1.BudgetsModule, gamification_module_1.GamificationModule, anomaly_module_1.AnomalyModule, merchant_rules_module_1.MerchantRulesModule, family_feed_module_1.FamilyFeedModule, community_price_module_1.CommunityPriceModule, inflation_shield_tracking_module_1.InflationShieldTrackingModule, receipt_split_module_1.ReceiptSplitModule, group_budget_mirror_module_1.GroupBudgetMirrorModule],
        controllers: [expenses_controller_1.ExpensesController],
        providers: [receipt_duplicate_service_1.ReceiptDuplicateService, expenses_service_1.ExpensesService, expense_bulk_service_1.ExpenseBulkService, expense_cross_account_service_1.ExpenseCrossAccountService, expense_created_hooks_service_1.ExpenseCreatedHooksService, expense_recurring_cron_1.ExpenseRecurringCron],
        exports: [expenses_service_1.ExpensesService, expense_bulk_service_1.ExpenseBulkService, expense_cross_account_service_1.ExpenseCrossAccountService, receipt_duplicate_service_1.ReceiptDuplicateService],
    })
], ExpensesModule);
//# sourceMappingURL=expenses.module.js.map