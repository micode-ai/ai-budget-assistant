"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CurrencyExchangeModule = void 0;
const common_1 = require("@nestjs/common");
const currency_exchange_controller_1 = require("./currency-exchange.controller");
const currency_exchange_service_1 = require("./currency-exchange.service");
const exchange_rate_service_1 = require("./exchange-rate.service");
const historical_rate_service_1 = require("./historical-rate.service");
let CurrencyExchangeModule = class CurrencyExchangeModule {
};
exports.CurrencyExchangeModule = CurrencyExchangeModule;
exports.CurrencyExchangeModule = CurrencyExchangeModule = __decorate([
    (0, common_1.Module)({
        controllers: [currency_exchange_controller_1.CurrencyExchangeController],
        providers: [currency_exchange_service_1.CurrencyExchangeService, exchange_rate_service_1.ExchangeRateService, historical_rate_service_1.HistoricalRateService],
        exports: [currency_exchange_service_1.CurrencyExchangeService, exchange_rate_service_1.ExchangeRateService, historical_rate_service_1.HistoricalRateService],
    })
], CurrencyExchangeModule);
//# sourceMappingURL=currency-exchange.module.js.map