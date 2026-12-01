"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthPublicModule = void 0;
const common_1 = require("@nestjs/common");
const oauth_module_1 = require("./oauth.module");
const oauth_token_controller_1 = require("./oauth-token.controller");
const oauth_token_service_1 = require("./oauth-token.service");
const public_api_enabled_guard_1 = require("./guards/public-api-enabled.guard");
const mcp_enabled_guard_1 = require("./guards/mcp-enabled.guard");
const oauth_metadata_controller_1 = require("./oauth-metadata.controller");
const oauth_register_controller_1 = require("./oauth-register.controller");
const oauth_register_service_1 = require("./oauth-register.service");
let OAuthPublicModule = class OAuthPublicModule {
};
exports.OAuthPublicModule = OAuthPublicModule;
exports.OAuthPublicModule = OAuthPublicModule = __decorate([
    (0, common_1.Module)({
        imports: [oauth_module_1.OAuthModule],
        controllers: [oauth_token_controller_1.OAuthTokenController, oauth_metadata_controller_1.OAuthMetadataController, oauth_register_controller_1.OAuthRegisterController],
        providers: [oauth_token_service_1.OAuthTokenService, oauth_register_service_1.OAuthRegisterService, public_api_enabled_guard_1.PublicApiEnabledGuard, mcp_enabled_guard_1.McpEnabledGuard],
        exports: [oauth_token_service_1.OAuthTokenService],
    })
], OAuthPublicModule);
//# sourceMappingURL=oauth-public.module.js.map