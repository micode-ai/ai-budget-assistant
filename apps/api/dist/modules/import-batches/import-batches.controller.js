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
exports.ImportBatchesController = void 0;
const common_1 = require("@nestjs/common");
const import_batches_service_1 = require("./import-batches.service");
const import_report_service_1 = require("./import-report.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
let ImportBatchesController = class ImportBatchesController {
    constructor(service, reportService) {
        this.service = service;
        this.reportService = reportService;
    }
    list(req) {
        return this.service.list(req.accountId);
    }
    report(req, id) {
        return this.reportService.getReport(req.accountId, req.user.currencyCode || 'USD', id);
    }
    rollback(req, id) {
        return this.service.rollback(req.accountId, id);
    }
};
exports.ImportBatchesController = ImportBatchesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ImportBatchesController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id/report'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ImportBatchesController.prototype, "report", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ImportBatchesController.prototype, "rollback", null);
exports.ImportBatchesController = ImportBatchesController = __decorate([
    (0, common_1.Controller)('import/batches'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [import_batches_service_1.ImportBatchesService,
        import_report_service_1.ImportReportService])
], ImportBatchesController);
//# sourceMappingURL=import-batches.controller.js.map