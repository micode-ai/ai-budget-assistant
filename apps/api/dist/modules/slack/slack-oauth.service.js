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
var SlackOAuthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackOAuthService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const web_api_1 = require("@slack/web-api");
const SCOPES = 'chat:write,im:history,im:read,im:write,files:read';
let SlackOAuthService = SlackOAuthService_1 = class SlackOAuthService {
    constructor(config) {
        this.logger = new common_1.Logger(SlackOAuthService_1.name);
        this.client = new web_api_1.WebClient();
        this.clientId = config.get('SLACK_CLIENT_ID') || '';
        this.clientSecret = config.get('SLACK_CLIENT_SECRET') || '';
        this.redirectUrl = config.get('SLACK_OAUTH_REDIRECT_URL') || '';
    }
    isConfigured() {
        return Boolean(this.clientId && this.clientSecret && this.redirectUrl);
    }
    buildAuthorizeUrl(state) {
        const p = new URLSearchParams({
            client_id: this.clientId,
            scope: SCOPES,
            state,
            redirect_uri: this.redirectUrl,
        });
        return `https://slack.com/oauth/v2/authorize?${p.toString()}`;
    }
    async exchangeCode(code) {
        const res = (await this.client.oauth.v2.access({
            client_id: this.clientId,
            client_secret: this.clientSecret,
            code,
            redirect_uri: this.redirectUrl,
        }));
        return {
            teamId: res.team?.id ?? '',
            teamName: res.team?.name,
            botToken: res.access_token ?? '',
            botUserId: res.bot_user_id ?? '',
            appId: res.app_id,
            enterpriseId: res.enterprise?.id,
            scope: res.scope,
            installedBySlackUserId: res.authed_user?.id,
        };
    }
};
exports.SlackOAuthService = SlackOAuthService;
exports.SlackOAuthService = SlackOAuthService = SlackOAuthService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], SlackOAuthService);
//# sourceMappingURL=slack-oauth.service.js.map