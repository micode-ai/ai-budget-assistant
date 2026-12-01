"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AllAccountsModule = void 0;
const common_1 = require("@nestjs/common");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const reports_module_1 = require("../reports/reports.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const account_groups_controller_1 = require("./account-groups.controller");
const account_groups_service_1 = require("./account-groups.service");
const all_accounts_controller_1 = require("./all-accounts.controller");
const all_accounts_service_1 = require("./all-accounts.service");
const consolidated_report_service_1 = require("./consolidated-report.service");
let AllAccountsModule = class AllAccountsModule {
};
exports.AllAccountsModule = AllAccountsModule;
exports.AllAccountsModule = AllAccountsModule = __decorate([
    (0, common_1.Module)({
        imports: [currency_exchange_module_1.CurrencyExchangeModule, subscriptions_module_1.SubscriptionsModule, reports_module_1.ReportsModule],
        controllers: [all_accounts_controller_1.AllAccountsController, account_groups_controller_1.AccountGroupsController],
        providers: [all_accounts_service_1.AllAccountsService, account_groups_service_1.AccountGroupsService, consolidated_report_service_1.ConsolidatedReportService],
        exports: [all_accounts_service_1.AllAccountsService, account_groups_service_1.AccountGroupsService],
    })
], AllAccountsModule);
//# sourceMappingURL=all-accounts.module.js.map