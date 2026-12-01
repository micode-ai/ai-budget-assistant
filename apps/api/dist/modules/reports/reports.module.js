"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsModule = void 0;
const common_1 = require("@nestjs/common");
const reports_controller_1 = require("./reports.controller");
const reports_service_1 = require("./reports.service");
const digest_service_1 = require("./digest.service");
const report_scheduler_service_1 = require("./report-scheduler.service");
const csv_generator_1 = require("./generators/csv-generator");
const pdf_generator_1 = require("./generators/pdf-generator");
const excel_generator_1 = require("./generators/excel-generator");
const database_module_1 = require("../../database/database.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
let ReportsModule = class ReportsModule {
};
exports.ReportsModule = ReportsModule;
exports.ReportsModule = ReportsModule = __decorate([
    (0, common_1.Module)({
        imports: [database_module_1.DatabaseModule, subscriptions_module_1.SubscriptionsModule, currency_exchange_module_1.CurrencyExchangeModule],
        controllers: [reports_controller_1.ReportsController],
        providers: [
            reports_service_1.ReportsService,
            digest_service_1.DigestService,
            report_scheduler_service_1.ReportSchedulerService,
            csv_generator_1.CsvGenerator,
            pdf_generator_1.PdfGenerator,
            excel_generator_1.ExcelGenerator,
        ],
        exports: [reports_service_1.ReportsService, digest_service_1.DigestService, csv_generator_1.CsvGenerator, pdf_generator_1.PdfGenerator, excel_generator_1.ExcelGenerator],
    })
], ReportsModule);
//# sourceMappingURL=reports.module.js.map