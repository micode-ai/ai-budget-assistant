"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvestmentsModule = void 0;
const common_1 = require("@nestjs/common");
const investments_controller_1 = require("./investments.controller");
const investments_service_1 = require("./investments.service");
const investment_insights_service_1 = require("./investment-insights.service");
const twelve_data_service_1 = require("./twelve-data.service");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
let InvestmentsModule = class InvestmentsModule {
};
exports.InvestmentsModule = InvestmentsModule;
exports.InvestmentsModule = InvestmentsModule = __decorate([
    (0, common_1.Module)({
        imports: [subscriptions_module_1.SubscriptionsModule],
        controllers: [investments_controller_1.InvestmentsController],
        providers: [investments_service_1.InvestmentsService, investment_insights_service_1.InvestmentInsightsService, twelve_data_service_1.TwelveDataService],
        exports: [investments_service_1.InvestmentsService, investment_insights_service_1.InvestmentInsightsService, twelve_data_service_1.TwelveDataService],
    })
], InvestmentsModule);
//# sourceMappingURL=investments.module.js.map