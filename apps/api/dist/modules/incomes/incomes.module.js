"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IncomesModule = void 0;
const common_1 = require("@nestjs/common");
const incomes_controller_1 = require("./incomes.controller");
const incomes_service_1 = require("./incomes.service");
const income_bulk_service_1 = require("./income-bulk.service");
const income_refund_service_1 = require("./income-refund.service");
const gamification_module_1 = require("../gamification/gamification.module");
const family_feed_module_1 = require("../family-feed/family-feed.module");
const wallet_currency_module_1 = require("../wallet/wallet-currency.module");
const group_budget_mirror_module_1 = require("../groups/group-budget-mirror.module");
const transaction_revisions_module_1 = require("../transaction-revisions/transaction-revisions.module");
let IncomesModule = class IncomesModule {
};
exports.IncomesModule = IncomesModule;
exports.IncomesModule = IncomesModule = __decorate([
    (0, common_1.Module)({
        imports: [transaction_revisions_module_1.TransactionRevisionsModule, wallet_currency_module_1.WalletCurrencyModule, gamification_module_1.GamificationModule, family_feed_module_1.FamilyFeedModule, group_budget_mirror_module_1.GroupBudgetMirrorModule],
        controllers: [incomes_controller_1.IncomesController],
        providers: [incomes_service_1.IncomesService, income_bulk_service_1.IncomeBulkService, income_refund_service_1.IncomeRefundService],
        exports: [incomes_service_1.IncomesService, income_bulk_service_1.IncomeBulkService],
    })
], IncomesModule);
//# sourceMappingURL=incomes.module.js.map