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
exports.OAuthRegisterController = void 0;
exports.clientIp = clientIp;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const mcp_enabled_guard_1 = require("./guards/mcp-enabled.guard");
const oauth_register_service_1 = require("./oauth-register.service");
function clientIp(req) {
    const ip = req.ip?.trim();
    if (ip)
        return ip;
    const raw = req.headers['x-real-ip'];
    const header = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    return header || 'unknown';
}
let OAuthRegisterController = class OAuthRegisterController {
    constructor(registrations) {
        this.registrations = registrations;
    }
    async register(body, req, res) {
        res.setHeader('Cache-Control', 'no-store');
        try {
            return await this.registrations.register(body, clientIp(req));
        }
        catch (e) {
            if (e instanceof common_1.HttpException && e.getStatus() === common_1.HttpStatus.TOO_MANY_REQUESTS) {
                res.setHeader('Retry-After', String(oauth_register_service_1.DCR_RATE_WINDOW_MS / 1000));
            }
            throw e;
        }
    }
};
exports.OAuthRegisterController = OAuthRegisterController;
__decorate([
    (0, common_1.Post)('register'),
    (0, common_1.HttpCode)(201),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], OAuthRegisterController.prototype, "register", null);
exports.OAuthRegisterController = OAuthRegisterController = __decorate([
    (0, swagger_1.ApiExcludeController)(),
    (0, common_1.Controller)('oauth'),
    (0, common_1.UseGuards)(mcp_enabled_guard_1.McpEnabledGuard),
    __metadata("design:paramtypes", [oauth_register_service_1.OAuthRegisterService])
], OAuthRegisterController);
//# sourceMappingURL=oauth-register.controller.js.map