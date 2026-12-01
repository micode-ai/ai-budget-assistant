"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncModule = void 0;
const common_1 = require("@nestjs/common");
const sync_controller_1 = require("./sync.controller");
const sync_service_1 = require("./sync.service");
const expenses_module_1 = require("../expenses/expenses.module");
const incomes_module_1 = require("../incomes/incomes.module");
const budgets_module_1 = require("../budgets/budgets.module");
const categories_module_1 = require("../categories/categories.module");
const community_price_module_1 = require("../community-prices/community-price.module");
const anomaly_module_1 = require("../anomaly/anomaly.module");
let SyncModule = class SyncModule {
};
exports.SyncModule = SyncModule;
exports.SyncModule = SyncModule = __decorate([
    (0, common_1.Module)({
        imports: [expenses_module_1.ExpensesModule, incomes_module_1.IncomesModule, budgets_module_1.BudgetsModule, categories_module_1.CategoriesModule, community_price_module_1.CommunityPriceModule, anomaly_module_1.AnomalyModule],
        controllers: [sync_controller_1.SyncController],
        providers: [sync_service_1.SyncService],
        exports: [sync_service_1.SyncService],
    })
], SyncModule);
//# sourceMappingURL=sync.module.js.map