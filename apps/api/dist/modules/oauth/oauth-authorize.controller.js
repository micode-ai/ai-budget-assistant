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
exports.OAuthAuthorizeController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const public_api_enabled_guard_1 = require("./guards/public-api-enabled.guard");
const oauth_authorize_service_1 = require("./oauth-authorize.service");
const authorize_dto_1 = require("./dto/authorize.dto");
let OAuthAuthorizeController = class OAuthAuthorizeController {
    constructor(authorize) {
        this.authorize = authorize;
    }
    preview(req, q) {
        return this.authorize.preview(req.user.id, q);
    }
    approve(req, dto) {
        return this.authorize.approve(req.user.id, dto);
    }
};
exports.OAuthAuthorizeController = OAuthAuthorizeController;
__decorate([
    (0, common_1.Get)('preview'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, authorize_dto_1.AuthorizePreviewQueryDto]),
    __metadata("design:returntype", void 0)
], OAuthAuthorizeController.prototype, "preview", null);
__decorate([
    (0, common_1.Post)('approve'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, authorize_dto_1.AuthorizeApproveDto]),
    __metadata("design:returntype", void 0)
], OAuthAuthorizeController.prototype, "approve", null);
exports.OAuthAuthorizeController = OAuthAuthorizeController = __decorate([
    (0, common_1.Controller)('oauth/authorize'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [oauth_authorize_service_1.OAuthAuthorizeService])
], OAuthAuthorizeController);
//# sourceMappingURL=oauth-authorize.controller.js.map