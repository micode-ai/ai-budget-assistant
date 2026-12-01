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
exports.LeafletsAdminController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("../admin/admin.guard");
const leaflets_admin_service_1 = require("./leaflets-admin.service");
const dto_1 = require("./dto");
let LeafletsAdminController = class LeafletsAdminController {
    constructor(service) {
        this.service = service;
    }
    upload(req, files) {
        return this.service.upload(req.user.id, files ?? []);
    }
    list() {
        return this.service.list();
    }
    stats(days) {
        return this.service.stats(days === undefined || days === '' ? 30 : Number(days));
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    recipients(id) {
        return this.service.recipients(id);
    }
    async updateLeaflet(id, body) {
        return this.service.updateLeaflet(id, (0, dto_1.parseBody)(dto_1.AdminLeafletUpdateSchema, body));
    }
    async updateItem(id, itemId, body) {
        return this.service.updateItem(id, itemId, (0, dto_1.parseBody)(dto_1.AdminLeafletItemUpdateSchema, body));
    }
    async deleteItem(id, itemId) {
        await this.service.deleteItem(id, itemId);
    }
    publish(req, id) {
        return this.service.publish(id, req.user.id);
    }
    unpublish(id) {
        return this.service.unpublish(id);
    }
};
exports.LeafletsAdminController = LeafletsAdminController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(202),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('files', leaflets_admin_service_1.LEAFLET_ADMIN_MAX_PAGES, { limits: { fileSize: leaflets_admin_service_1.LEAFLET_ADMIN_MAX_MB * 1024 * 1024 } })),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.UploadedFiles)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Array]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "upload", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('stats'),
    __param(0, (0, common_1.Query)('days')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/recipients'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "recipients", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "updateLeaflet", null);
__decorate([
    (0, common_1.Patch)(':id/items/:itemId'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "updateItem", null);
__decorate([
    (0, common_1.Delete)(':id/items/:itemId'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('itemId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "deleteItem", null);
__decorate([
    (0, common_1.Post)(':id/publish'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "publish", null);
__decorate([
    (0, common_1.Post)(':id/unpublish'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], LeafletsAdminController.prototype, "unpublish", null);
exports.LeafletsAdminController = LeafletsAdminController = __decorate([
    (0, common_1.Controller)('admin/leaflets'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard),
    __metadata("design:paramtypes", [leaflets_admin_service_1.LeafletsAdminService])
], LeafletsAdminController);
//# sourceMappingURL=leaflets-admin.controller.js.map