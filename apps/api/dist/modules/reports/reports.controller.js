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
exports.ReportsController = void 0;
const common_1 = require("@nestjs/common");
const reports_service_1 = require("./reports.service");
const digest_service_1 = require("./digest.service");
const report_scheduler_service_1 = require("./report-scheduler.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const dto_1 = require("./dto");
let ReportsController = class ReportsController {
    constructor(reportsService, digestService, schedulerService) {
        this.reportsService = reportsService;
        this.digestService = digestService;
        this.schedulerService = schedulerService;
    }
    async generateReport(req, dto) {
        return this.reportsService.generateReport(req.accountId, req.user.id, dto, req.user.currencyCode || 'USD');
    }
    async listReports(req) {
        return this.reportsService.listReports(req.accountId, req.user.id);
    }
    async getPreferences(req) {
        return this.reportsService.getPreferences(req.user.id);
    }
    async updatePreferences(req, dto) {
        return this.reportsService.updatePreferences(req.user.id, dto);
    }
    async getMonthlyDigest(req, month) {
        return this.digestService.getDigest(req.accountId, month);
    }
    async triggerWeeklyEmail(req) {
        await this.schedulerService.processWeeklyEmailsForUser(req.user.id);
        return { success: true };
    }
    async deleteReport(req, id) {
        return this.reportsService.deleteReport(req.accountId, req.user.id, id);
    }
    async downloadReport(req, id, res) {
        return this.reportsService.downloadReport(req.accountId, req.user.id, id, res);
    }
};
exports.ReportsController = ReportsController;
__decorate([
    (0, common_1.Post)('generate'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.GenerateReportDto]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "generateReport", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "listReports", null);
__decorate([
    (0, common_1.Get)('preferences'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "getPreferences", null);
__decorate([
    (0, common_1.Patch)('preferences'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.UpdateReportPreferencesDto]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "updatePreferences", null);
__decorate([
    (0, common_1.Get)('monthly-digest'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('month')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "getMonthlyDigest", null);
__decorate([
    (0, common_1.Post)('trigger-weekly'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "triggerWeeklyEmail", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "deleteReport", null);
__decorate([
    (0, common_1.Get)(':id/download'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "downloadReport", null);
exports.ReportsController = ReportsController = __decorate([
    (0, common_1.Controller)('reports'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [reports_service_1.ReportsService,
        digest_service_1.DigestService,
        report_scheduler_service_1.ReportSchedulerService])
], ReportsController);
//# sourceMappingURL=reports.controller.js.map