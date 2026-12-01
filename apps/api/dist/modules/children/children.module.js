"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChildrenModule = void 0;
const common_1 = require("@nestjs/common");
const children_controller_1 = require("./children.controller");
const children_service_1 = require("./children.service");
const child_category_rules_cron_1 = require("./child-category-rules.cron");
const child_product_rules_service_1 = require("./child-product-rules.service");
const child_statement_service_1 = require("./child-statement.service");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
let ChildrenModule = class ChildrenModule {
};
exports.ChildrenModule = ChildrenModule;
exports.ChildrenModule = ChildrenModule = __decorate([
    (0, common_1.Module)({
        imports: [subscriptions_module_1.SubscriptionsModule, currency_exchange_module_1.CurrencyExchangeModule],
        controllers: [children_controller_1.ChildrenController, children_controller_1.ExpenseChildrenController],
        providers: [child_category_rules_cron_1.ChildCategoryRulesCron, children_service_1.ChildrenService, child_product_rules_service_1.ChildProductRulesService, child_statement_service_1.ChildStatementService],
        exports: [children_service_1.ChildrenService, child_product_rules_service_1.ChildProductRulesService],
    })
], ChildrenModule);
//# sourceMappingURL=children.module.js.map