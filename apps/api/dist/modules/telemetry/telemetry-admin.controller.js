"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryAdminController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("../admin/admin.guard");
const telemetry_service_1 = require("./telemetry.service");
let TelemetryAdminController = class TelemetryAdminController {
    constructor(service) {
        this.service = service;
    }
    async funnel(days, includeInternal, formFactor, platform) {
        return this.service.getFunnel(Number(days), {
            includeInternal: includeInternal === 'true',
            formFactor: (0, telemetry_service_1.parseFormFactor)(formFactor),
            platform: (0, telemetry_service_1.parsePlatform)(platform),
        });
    }
};
exports.TelemetryAdminController = TelemetryAdminController;
__decorate([
    (0, common_1.Get)('funnel'),
    __param(0, (0, common_1.Query)('days')),
    __param(1, (0, common_1.Query)('includeInternal')),
    __param(2, (0, common_1.Query)('formFactor')),
    __param(3, (0, common_1.Query)('platform')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], TelemetryAdminController.prototype, "funnel", null);
exports.TelemetryAdminController = TelemetryAdminController = __decorate([
    (0, common_1.Controller)('admin/telemetry'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard),
    __metadata("design:paramtypes", [telemetry_service_1.TelemetryService])
], TelemetryAdminController);
//# sourceMappingURL=telemetry-admin.controller.js.map