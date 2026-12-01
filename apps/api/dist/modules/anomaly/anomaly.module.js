"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnomalyModule = void 0;
const common_1 = require("@nestjs/common");
const anomaly_service_1 = require("./anomaly.service");
const anomaly_detectors_service_1 = require("./anomaly-detectors.service");
const anomaly_alert_writer_service_1 = require("./anomaly-alert-writer.service");
const anomaly_controller_1 = require("./anomaly.controller");
const price_history_module_1 = require("../price-history/price-history.module");
let AnomalyModule = class AnomalyModule {
};
exports.AnomalyModule = AnomalyModule;
exports.AnomalyModule = AnomalyModule = __decorate([
    (0, common_1.Module)({
        imports: [price_history_module_1.PriceHistoryModule],
        controllers: [anomaly_controller_1.AnomalyController],
        providers: [anomaly_service_1.AnomalyService, anomaly_detectors_service_1.AnomalyDetectorsService, anomaly_alert_writer_service_1.AnomalyAlertWriterService],
        exports: [anomaly_service_1.AnomalyService],
    })
], AnomalyModule);
//# sourceMappingURL=anomaly.module.js.map