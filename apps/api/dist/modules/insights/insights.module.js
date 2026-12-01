"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InsightsModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const insights_controller_1 = require("./insights.controller");
const insights_service_1 = require("./insights.service");
const ai_insights_service_1 = require("./ai-insights.service");
const story_service_1 = require("./story.service");
const fat_finder_service_1 = require("./fat-finder.service");
const cash_flow_forecast_service_1 = require("./cash-flow-forecast.service");
const net_worth_service_1 = require("./net-worth.service");
const net_worth_controller_1 = require("./net-worth.controller");
const safe_to_spend_service_1 = require("./safe-to-spend.service");
const wrapped_service_1 = require("./wrapped.service");
const inflation_shield_service_1 = require("./inflation-shield.service");
const insight_notification_ledger_service_1 = require("./insight-notification-ledger.service");
const inflation_shield_notify_cron_1 = require("./inflation-shield-notify.cron");
const monthly_wrapped_notify_cron_1 = require("./monthly-wrapped-notify.cron");
const real_salary_service_1 = require("./real-salary/real-salary.service");
const real_salary_brief_pdf_1 = require("./real-salary/real-salary-brief.pdf");
const official_inflation_service_1 = require("./real-salary/official-inflation.service");
const coicop_classifier_service_1 = require("./real-salary/coicop-classifier.service");
const eurostat_client_1 = require("./real-salary/eurostat.client");
const budgets_module_1 = require("../budgets/budgets.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const wallet_module_1 = require("../wallet/wallet.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const price_history_module_1 = require("../price-history/price-history.module");
const gamification_module_1 = require("../gamification/gamification.module");
const inflation_shield_tracking_module_1 = require("./inflation-shield-tracking.module");
let InsightsModule = class InsightsModule {
};
exports.InsightsModule = InsightsModule;
exports.InsightsModule = InsightsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            budgets_module_1.BudgetsModule,
            subscriptions_module_1.SubscriptionsModule,
            config_1.ConfigModule,
            wallet_module_1.WalletModule,
            currency_exchange_module_1.CurrencyExchangeModule,
            price_history_module_1.PriceHistoryModule,
            gamification_module_1.GamificationModule,
            inflation_shield_tracking_module_1.InflationShieldTrackingModule,
        ],
        controllers: [insights_controller_1.InsightsController, net_worth_controller_1.NetWorthController],
        providers: [
            insights_service_1.InsightsService,
            ai_insights_service_1.AiInsightsService,
            story_service_1.StoryService,
            fat_finder_service_1.FatFinderService,
            safe_to_spend_service_1.SafeToSpendService,
            net_worth_service_1.NetWorthService,
            cash_flow_forecast_service_1.CashFlowForecastService,
            wrapped_service_1.WrappedService,
            inflation_shield_service_1.InflationShieldService,
            insight_notification_ledger_service_1.InsightNotificationLedger,
            inflation_shield_notify_cron_1.InflationShieldNotifyCron,
            monthly_wrapped_notify_cron_1.MonthlyWrappedNotifyCron,
            real_salary_service_1.RealSalaryService,
            real_salary_brief_pdf_1.RealSalaryBriefPdf,
            official_inflation_service_1.OfficialInflationService,
            coicop_classifier_service_1.CoicopClassifierService,
            eurostat_client_1.EurostatClient,
        ],
        exports: [
            insights_service_1.InsightsService,
            ai_insights_service_1.AiInsightsService,
            story_service_1.StoryService,
            fat_finder_service_1.FatFinderService,
            safe_to_spend_service_1.SafeToSpendService,
            wrapped_service_1.WrappedService,
            inflation_shield_service_1.InflationShieldService,
            real_salary_service_1.RealSalaryService,
            coicop_classifier_service_1.CoicopClassifierService,
        ],
    })
], InsightsModule);
//# sourceMappingURL=insights.module.js.map