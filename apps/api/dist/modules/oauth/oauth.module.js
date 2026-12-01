"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthModule = void 0;
const common_1 = require("@nestjs/common");
const developer_apps_controller_1 = require("./developer-apps.controller");
const oauth_authorize_controller_1 = require("./oauth-authorize.controller");
const oauth_authorize_service_1 = require("./oauth-authorize.service");
const connected_apps_controller_1 = require("./connected-apps.controller");
const oauth_token_cleanup_cron_1 = require("./oauth-token-cleanup.cron");
const oauth_grants_service_1 = require("./oauth-grants.service");
const oauth_clients_service_1 = require("./oauth-clients.service");
const public_api_enabled_guard_1 = require("./guards/public-api-enabled.guard");
let OAuthModule = class OAuthModule {
};
exports.OAuthModule = OAuthModule;
exports.OAuthModule = OAuthModule = __decorate([
    (0, common_1.Module)({
        controllers: [developer_apps_controller_1.DeveloperAppsController, oauth_authorize_controller_1.OAuthAuthorizeController, connected_apps_controller_1.ConnectedAppsController],
        providers: [
            oauth_clients_service_1.OAuthClientsService,
            oauth_grants_service_1.OAuthGrantsService,
            oauth_authorize_service_1.OAuthAuthorizeService,
            public_api_enabled_guard_1.PublicApiEnabledGuard,
            oauth_token_cleanup_cron_1.OAuthTokenCleanupCron,
        ],
        exports: [oauth_clients_service_1.OAuthClientsService, oauth_grants_service_1.OAuthGrantsService],
    })
], OAuthModule);
//# sourceMappingURL=oauth.module.js.map