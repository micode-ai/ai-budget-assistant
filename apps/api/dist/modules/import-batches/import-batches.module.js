"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBatchesModule = void 0;
const common_1 = require("@nestjs/common");
const import_batches_controller_1 = require("./import-batches.controller");
const import_batches_service_1 = require("./import-batches.service");
const import_report_service_1 = require("./import-report.service");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
let ImportBatchesModule = class ImportBatchesModule {
};
exports.ImportBatchesModule = ImportBatchesModule;
exports.ImportBatchesModule = ImportBatchesModule = __decorate([
    (0, common_1.Module)({
        imports: [currency_exchange_module_1.CurrencyExchangeModule],
        controllers: [import_batches_controller_1.ImportBatchesController],
        providers: [import_batches_service_1.ImportBatchesService, import_report_service_1.ImportReportService],
        exports: [import_batches_service_1.ImportBatchesService],
    })
], ImportBatchesModule);
//# sourceMappingURL=import-batches.module.js.map