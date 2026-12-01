"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChartsModule = void 0;
const common_1 = require("@nestjs/common");
const chart_render_service_1 = require("./chart-render.service");
const chart_data_service_1 = require("./chart-data.service");
const charts_service_1 = require("./charts.service");
const chart_delivery_service_1 = require("./chart-delivery.service");
const chart_sender_registry_1 = require("./chart-sender.registry");
const budgets_module_1 = require("../budgets/budgets.module");
const insights_module_1 = require("../insights/insights.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const debts_module_1 = require("../debts/debts.module");
let ChartsModule = class ChartsModule {
};
exports.ChartsModule = ChartsModule;
exports.ChartsModule = ChartsModule = __decorate([
    (0, common_1.Module)({
        imports: [budgets_module_1.BudgetsModule, insights_module_1.InsightsModule, currency_exchange_module_1.CurrencyExchangeModule, subscriptions_module_1.SubscriptionsModule, debts_module_1.DebtsModule],
        providers: [
            chart_render_service_1.ChartRenderService,
            chart_data_service_1.ChartDataService,
            charts_service_1.ChartsService,
            chart_sender_registry_1.ChartSenderRegistry,
            chart_delivery_service_1.ChartDeliveryService,
        ],
        exports: [
            chart_render_service_1.ChartRenderService,
            chart_data_service_1.ChartDataService,
            charts_service_1.ChartsService,
            chart_sender_registry_1.ChartSenderRegistry,
            chart_delivery_service_1.ChartDeliveryService,
        ],
    })
], ChartsModule);
//# sourceMappingURL=charts.module.js.map