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
var SlackOAuthController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackOAuthController = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const ioredis_1 = require("ioredis");
const slack_oauth_service_1 = require("./slack-oauth.service");
const slack_installation_service_1 = require("./slack-installation.service");
const types_1 = require("./types");
const oauth_pages_1 = require("./helpers/oauth-pages");
let SlackOAuthController = SlackOAuthController_1 = class SlackOAuthController {
    constructor(oauth, installations, redis) {
        this.oauth = oauth;
        this.installations = installations;
        this.redis = redis;
        this.logger = new common_1.Logger(SlackOAuthController_1.name);
    }
    async install(res) {
        if (!this.oauth.isConfigured()) {
            res.status(503).send((0, oauth_pages_1.notConfiguredPage)());
            return;
        }
        const state = (0, crypto_1.randomBytes)(16).toString('hex');
        await this.redis.set(`slack:oauth_state:${state}`, '1', 'EX', 600, 'NX');
        res.redirect(this.oauth.buildAuthorizeUrl(state));
    }
    async callback(code, state, error, res) {
        if (error) {
            res.status(400).send((0, oauth_pages_1.errorPage)('Installation was cancelled.'));
            return;
        }
        if (!code || !state) {
            res.status(400).send((0, oauth_pages_1.errorPage)('Missing authorization code or state.'));
            return;
        }
        const existed = await this.redis.del(`slack:oauth_state:${state}`);
        if (existed !== 1) {
            res.status(400).send((0, oauth_pages_1.errorPage)('Invalid or expired link. Please start the installation again.'));
            return;
        }
        try {
            const r = await this.oauth.exchangeCode(code);
            if (!r.teamId || !r.botToken || !r.botUserId) {
                throw new Error('Incomplete OAuth response from Slack');
            }
            await this.installations.upsert({
                teamId: r.teamId,
                teamName: r.teamName,
                botTokenPlain: r.botToken,
                botUserId: r.botUserId,
                appId: r.appId,
                enterpriseId: r.enterpriseId,
                scope: r.scope,
                installedBySlackUserId: r.installedBySlackUserId,
            });
            res.status(200).send((0, oauth_pages_1.successPage)(r.teamName));
        }
        catch (err) {
            this.logger.error(`OAuth callback failed: ${err instanceof Error ? err.stack || err.message : err}`);
            res.status(500).send((0, oauth_pages_1.errorPage)('Something went wrong installing the app. Please try again.'));
        }
    }
};
exports.SlackOAuthController = SlackOAuthController;
__decorate([
    (0, common_1.Get)('install'),
    __param(0, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SlackOAuthController.prototype, "install", null);
__decorate([
    (0, common_1.Get)('oauth/callback'),
    __param(0, (0, common_1.Query)('code')),
    __param(1, (0, common_1.Query)('state')),
    __param(2, (0, common_1.Query)('error')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], SlackOAuthController.prototype, "callback", null);
exports.SlackOAuthController = SlackOAuthController = SlackOAuthController_1 = __decorate([
    (0, common_1.Controller)('slack'),
    __param(2, (0, common_1.Inject)(types_1.SLACK_REDIS)),
    __metadata("design:paramtypes", [slack_oauth_service_1.SlackOAuthService,
        slack_installation_service_1.SlackInstallationService,
        ioredis_1.default])
], SlackOAuthController);
//# sourceMappingURL=slack-oauth.controller.js.map