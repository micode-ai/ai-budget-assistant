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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthMetadataController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const mcp_enabled_guard_1 = require("./guards/mcp-enabled.guard");
const mcp_config_1 = require("./mcp.config");
const CLIENT_AUTH_METHODS = ['none', 'client_secret_basic', 'client_secret_post'];
let OAuthMetadataController = class OAuthMetadataController {
    constructor(config) {
        this.config = config;
    }
    authorizationServer() {
        const issuer = (0, mcp_config_1.oauthIssuer)(this.config);
        return {
            issuer,
            authorization_endpoint: (0, mcp_config_1.oauthAuthorizeUrl)(this.config),
            token_endpoint: `${issuer}/oauth/token`,
            revocation_endpoint: `${issuer}/oauth/revoke`,
            registration_endpoint: `${issuer}/oauth/register`,
            scopes_supported: [...mcp_config_1.MCP_DEFAULT_SCOPES],
            response_types_supported: ['code'],
            grant_types_supported: ['authorization_code', 'refresh_token'],
            code_challenge_methods_supported: ['S256'],
            token_endpoint_auth_methods_supported: [...CLIENT_AUTH_METHODS],
            revocation_endpoint_auth_methods_supported: [...CLIENT_AUTH_METHODS],
        };
    }
    protectedResource() {
        return this.resourceMetadata();
    }
    protectedResourceMcp() {
        return this.resourceMetadata();
    }
    resourceMetadata() {
        return {
            resource: (0, mcp_config_1.mcpResourceUrl)(this.config),
            authorization_servers: [(0, mcp_config_1.oauthIssuer)(this.config)],
            scopes_supported: [...mcp_config_1.MCP_DEFAULT_SCOPES],
            bearer_methods_supported: ['header'],
        };
    }
};
exports.OAuthMetadataController = OAuthMetadataController;
__decorate([
    (0, common_1.Get)('oauth-authorization-server'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OAuthMetadataController.prototype, "authorizationServer", null);
__decorate([
    (0, common_1.Get)('oauth-protected-resource'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OAuthMetadataController.prototype, "protectedResource", null);
__decorate([
    (0, common_1.Get)('oauth-protected-resource/mcp'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OAuthMetadataController.prototype, "protectedResourceMcp", null);
exports.OAuthMetadataController = OAuthMetadataController = __decorate([
    (0, swagger_1.ApiExcludeController)(),
    (0, common_1.Controller)('.well-known'),
    (0, common_1.UseGuards)(mcp_enabled_guard_1.McpEnabledGuard),
    __metadata("design:paramtypes", [config_1.ConfigService])
], OAuthMetadataController);
//# sourceMappingURL=oauth-metadata.controller.js.map