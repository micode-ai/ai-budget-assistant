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
exports.SupportAdminController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("../admin/admin.guard");
const support_admin_service_1 = require("./support-admin.service");
const dto_1 = require("./dto");
let SupportAdminController = class SupportAdminController {
    constructor(service) {
        this.service = service;
    }
    async unreadCount() {
        return { total: await this.service.unreadTotal() };
    }
    listThreads(query) {
        return this.service.listThreads(query.filter ?? 'open');
    }
    getThread(id) {
        return this.service.getThread(id);
    }
    reply(id, dto) {
        return this.service.reply(id, dto.body, 'admin');
    }
    updateThread(id, dto) {
        return this.service.updateThread(id, dto);
    }
    retranslate(id) {
        return this.service.retranslate(id);
    }
};
exports.SupportAdminController = SupportAdminController;
__decorate([
    (0, common_1.Get)('unread-count'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SupportAdminController.prototype, "unreadCount", null);
__decorate([
    (0, common_1.Get)('threads'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.AdminSupportThreadsQueryDto]),
    __metadata("design:returntype", Promise)
], SupportAdminController.prototype, "listThreads", null);
__decorate([
    (0, common_1.Get)('threads/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SupportAdminController.prototype, "getThread", null);
__decorate([
    (0, common_1.Post)('threads/:id/reply'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.AdminSupportReplyBodyDto]),
    __metadata("design:returntype", Promise)
], SupportAdminController.prototype, "reply", null);
__decorate([
    (0, common_1.Patch)('threads/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.AdminUpdateSupportThreadBodyDto]),
    __metadata("design:returntype", Promise)
], SupportAdminController.prototype, "updateThread", null);
__decorate([
    (0, common_1.Post)('messages/:id/translate'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SupportAdminController.prototype, "retranslate", null);
exports.SupportAdminController = SupportAdminController = __decorate([
    (0, common_1.Controller)('admin/support'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard),
    __metadata("design:paramtypes", [support_admin_service_1.SupportAdminService])
], SupportAdminController);
//# sourceMappingURL=support-admin.controller.js.map