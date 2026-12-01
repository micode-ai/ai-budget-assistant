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
exports.DeveloperAppsController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const public_api_enabled_guard_1 = require("./guards/public-api-enabled.guard");
const oauth_clients_service_1 = require("./oauth-clients.service");
const developer_app_dto_1 = require("./dto/developer-app.dto");
let DeveloperAppsController = class DeveloperAppsController {
    constructor(clients) {
        this.clients = clients;
    }
    async list(req) {
        return { apps: await this.clients.listForOwner(req.user.id) };
    }
    create(req, dto) {
        return this.clients.create(req.user.id, dto);
    }
    update(req, id, dto) {
        return this.clients.update(req.user.id, id, dto);
    }
    rotateSecret(req, id) {
        return this.clients.rotateSecret(req.user.id, id);
    }
    async remove(req, id) {
        await this.clients.remove(req.user.id, id);
    }
};
exports.DeveloperAppsController = DeveloperAppsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], DeveloperAppsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, developer_app_dto_1.CreateDeveloperAppDto]),
    __metadata("design:returntype", void 0)
], DeveloperAppsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, developer_app_dto_1.UpdateDeveloperAppDto]),
    __metadata("design:returntype", void 0)
], DeveloperAppsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/rotate-secret'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DeveloperAppsController.prototype, "rotateSecret", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], DeveloperAppsController.prototype, "remove", null);
exports.DeveloperAppsController = DeveloperAppsController = __decorate([
    (0, common_1.Controller)('developer/apps'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [oauth_clients_service_1.OAuthClientsService])
], DeveloperAppsController);
//# sourceMappingURL=developer-apps.controller.js.map