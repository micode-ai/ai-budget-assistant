"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBudgetMirrorModule = void 0;
const common_1 = require("@nestjs/common");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const group_budget_mirror_service_1 = require("./group-budget-mirror.service");
const group_budget_mirror_cron_1 = require("./group-budget-mirror.cron");
let GroupBudgetMirrorModule = class GroupBudgetMirrorModule {
};
exports.GroupBudgetMirrorModule = GroupBudgetMirrorModule;
exports.GroupBudgetMirrorModule = GroupBudgetMirrorModule = __decorate([
    (0, common_1.Module)({
        imports: [currency_exchange_module_1.CurrencyExchangeModule],
        providers: [group_budget_mirror_service_1.GroupBudgetMirrorService, group_budget_mirror_cron_1.GroupBudgetMirrorCron],
        exports: [group_budget_mirror_service_1.GroupBudgetMirrorService],
    })
], GroupBudgetMirrorModule);
//# sourceMappingURL=group-budget-mirror.module.js.map