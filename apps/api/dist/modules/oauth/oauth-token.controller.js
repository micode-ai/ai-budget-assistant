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
exports.OAuthTokenController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const oauth_token_doc_1 = require("./dto/oauth-token.doc");
const public_api_enabled_guard_1 = require("./guards/public-api-enabled.guard");
const oauth_token_service_1 = require("./oauth-token.service");
let OAuthTokenController = class OAuthTokenController {
    constructor(tokens) {
        this.tokens = tokens;
    }
    async token(body, authorization, res) {
        noStore(res);
        try {
            return await this.tokens.token(body ?? {}, authorization);
        }
        catch (e) {
            decorateError(e, authorization, res);
            throw e;
        }
    }
    async revoke(body, authorization, res) {
        noStore(res);
        try {
            return await this.tokens.revoke(body ?? {}, authorization);
        }
        catch (e) {
            decorateError(e, authorization, res);
            throw e;
        }
    }
};
exports.OAuthTokenController = OAuthTokenController;
__decorate([
    (0, common_1.Post)('token'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ operationId: 'issueToken' }),
    (0, oauth_token_doc_1.ApiOAuthTokenDocs)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('authorization')),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], OAuthTokenController.prototype, "token", null);
__decorate([
    (0, common_1.Post)('revoke'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ operationId: 'revokeToken' }),
    (0, oauth_token_doc_1.ApiOAuthRevokeDocs)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('authorization')),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], OAuthTokenController.prototype, "revoke", null);
exports.OAuthTokenController = OAuthTokenController = __decorate([
    (0, swagger_1.ApiTags)('OAuth'),
    (0, common_1.Controller)('oauth'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard),
    __metadata("design:paramtypes", [oauth_token_service_1.OAuthTokenService])
], OAuthTokenController);
function noStore(res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
}
function decorateError(e, authorization, res) {
    if (!(e instanceof oauth_token_service_1.OAuthTokenError))
        return;
    if (e.code === 'invalid_client' && authorization && /^Basic\s/i.test(authorization)) {
        res.setHeader('WWW-Authenticate', 'Basic realm="oauth"');
    }
    if (e.code === 'slow_down')
        res.setHeader('Retry-After', '60');
}
//# sourceMappingURL=oauth-token.controller.js.map