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
exports.AllAccountsController = void 0;
exports.parsePeriod = parsePeriod;
exports.parseIdList = parseIdList;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const all_accounts_service_1 = require("./all-accounts.service");
const consolidated_report_service_1 = require("./consolidated-report.service");
const consolidated_report_dto_1 = require("./dto/consolidated-report.dto");
const MAX_DAYS = 1096;
const DAY_MS = 86400000;
function parseDay(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s))
        throw new common_1.BadRequestException('Dates must be YYYY-MM-DD');
    const ms = Date.parse(`${s}T00:00:00.000Z`);
    if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== s)
        throw new common_1.BadRequestException('Invalid date');
    return ms;
}
function parsePeriod(start, end) {
    const s = parseDay(start);
    const e = parseDay(end);
    if (e < s)
        throw new common_1.BadRequestException('end must not be before start');
    if ((e - s) / DAY_MS > MAX_DAYS)
        throw new common_1.BadRequestException(`Period must not exceed ${MAX_DAYS} days`);
    return { start: start, end: end };
}
function parseIdList(v) {
    return (v ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 100);
}
let AllAccountsController = class AllAccountsController {
    constructor(service, reportService) {
        this.service = service;
        this.reportService = reportService;
    }
    report(req, body) {
        parsePeriod(body.startDate, body.endDate);
        return this.reportService.generate({ id: req.user.id, currencyCode: req.user.currencyCode || 'USD' }, body);
    }
    analytics(req, start, end, exclude) {
        const period = parsePeriod(start, end);
        return this.service.getAnalytics({ id: req.user.id, currencyCode: req.user.currencyCode || 'USD' }, { ...period, exclude: parseIdList(exclude), onlyAccountIds: null, groupId: null });
    }
};
exports.AllAccountsController = AllAccountsController;
__decorate([
    (0, common_1.Post)('reports'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, consolidated_report_dto_1.ConsolidatedReportBody]),
    __metadata("design:returntype", void 0)
], AllAccountsController.prototype, "report", null);
__decorate([
    (0, common_1.Get)('analytics'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('start')),
    __param(2, (0, common_1.Query)('end')),
    __param(3, (0, common_1.Query)('exclude')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", void 0)
], AllAccountsController.prototype, "analytics", null);
exports.AllAccountsController = AllAccountsController = __decorate([
    (0, common_1.Controller)('all-accounts'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [all_accounts_service_1.AllAccountsService,
        consolidated_report_service_1.ConsolidatedReportService])
], AllAccountsController);
//# sourceMappingURL=all-accounts.controller.js.map