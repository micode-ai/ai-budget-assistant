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
exports.LeafletsController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const admin_emails_util_1 = require("../admin/admin-emails.util");
const leaflets_service_1 = require("./leaflets.service");
const leaflet_budget_service_1 = require("./leaflet-budget.service");
const dto_1 = require("./dto");
function isAdmin(req) {
    const email = req.user?.email?.trim().toLowerCase();
    return !!email && (0, admin_emails_util_1.parseAdminEmails)().includes(email);
}
let LeafletsController = class LeafletsController {
    constructor(service, budgetService) {
        this.service = service;
        this.budgetService = budgetService;
    }
    async create(req, body) {
        return this.service.create(req.accountId, req.user.id, (0, dto_1.parseBody)(dto_1.CreateLeafletRequestSchema, body));
    }
    budget(req) {
        return this.budgetService.get(req.user.id);
    }
    async markPushOpened(req, body) {
        const { pushKey } = (0, dto_1.parseBody)(dto_1.LeafletPushOpenedSchema, body);
        await this.service.markPushOpened(req.user.id, pushKey);
    }
    async markAdded(req, itemId) {
        await this.service.markAdded(req.accountId, itemId);
    }
    findActive(req) {
        return this.service.findActive(req.accountId);
    }
    findOne(req, id) {
        return this.service.findOne(req.accountId, id);
    }
    async readPage(req, id, body) {
        const dto = (0, dto_1.parseBody)(dto_1.LeafletPageRequestSchema, body);
        return this.service.readPage(req.accountId, req.user.id, id, dto, isAdmin(req));
    }
    async uploadPdf(req, id, body) {
        const dto = (0, dto_1.parseBody)(dto_1.LeafletPdfRequestSchema, body);
        return this.service.startPdf(req.accountId, req.user.id, id, dto, isAdmin(req));
    }
};
exports.LeafletsController = LeafletsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('budget'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "budget", null);
__decorate([
    (0, common_1.Post)('push-opened'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "markPushOpened", null);
__decorate([
    (0, common_1.Post)('items/:itemId/added'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('itemId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "markAdded", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "findActive", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(':id/pages'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "readPage", null);
__decorate([
    (0, common_1.Post)(':id/pdf'),
    (0, common_1.HttpCode)(202),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], LeafletsController.prototype, "uploadPdf", null);
exports.LeafletsController = LeafletsController = __decorate([
    (0, common_1.Controller)('leaflets'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [leaflets_service_1.LeafletsService,
        leaflet_budget_service_1.LeafletBudgetService])
], LeafletsController);
//# sourceMappingURL=leaflets.controller.js.map