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
exports.ConnectedAppsController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const public_api_enabled_guard_1 = require("./guards/public-api-enabled.guard");
const oauth_grants_service_1 = require("./oauth-grants.service");
let ConnectedAppsController = class ConnectedAppsController {
    constructor(grants) {
        this.grants = grants;
    }
    list(req) {
        return this.grants.listConnectedApps(req.user.id);
    }
    async disconnect(req, grantId) {
        await this.grants.disconnectAsUser(req.user.id, grantId);
    }
    async removeAccount(req, grantId, accountId) {
        await this.grants.removeAccountAsUser(req.user.id, grantId, accountId);
    }
};
exports.ConnectedAppsController = ConnectedAppsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ConnectedAppsController.prototype, "list", null);
__decorate([
    (0, common_1.Delete)(':grantId'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('grantId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ConnectedAppsController.prototype, "disconnect", null);
__decorate([
    (0, common_1.Delete)(':grantId/accounts/:accountId'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('grantId')),
    __param(2, (0, common_1.Param)('accountId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], ConnectedAppsController.prototype, "removeAccount", null);
exports.ConnectedAppsController = ConnectedAppsController = __decorate([
    (0, common_1.Controller)('connected-apps'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [oauth_grants_service_1.OAuthGrantsService])
], ConnectedAppsController);
//# sourceMappingURL=connected-apps.controller.js.map