"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryModule = void 0;
const common_1 = require("@nestjs/common");
const telemetry_controller_1 = require("./telemetry.controller");
const telemetry_admin_controller_1 = require("./telemetry-admin.controller");
const telemetry_service_1 = require("./telemetry.service");
const telemetry_cleanup_cron_1 = require("./telemetry-cleanup.cron");
const client_errors_service_1 = require("./client-errors.service");
let TelemetryModule = class TelemetryModule {
};
exports.TelemetryModule = TelemetryModule;
exports.TelemetryModule = TelemetryModule = __decorate([
    (0, common_1.Module)({
        controllers: [telemetry_controller_1.TelemetryController, telemetry_admin_controller_1.TelemetryAdminController],
        providers: [telemetry_service_1.TelemetryService, telemetry_cleanup_cron_1.TelemetryCleanupCron, client_errors_service_1.ClientErrorsService],
    })
], TelemetryModule);
//# sourceMappingURL=telemetry.module.js.map