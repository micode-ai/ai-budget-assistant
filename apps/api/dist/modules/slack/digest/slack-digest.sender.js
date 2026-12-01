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
var SlackDigestSender_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackDigestSender = void 0;
const common_1 = require("@nestjs/common");
const digest_channel_registry_1 = require("../../voice-digest/digest-channel.registry");
const slack_client_service_1 = require("../slack-client.service");
const slack_link_service_1 = require("../slack-link.service");
const BLOCKED_ERROR_CODES = new Set([
    'channel_not_found',
    'is_archived',
    'account_inactive',
    'not_in_channel',
    'user_not_found',
    'invalid_auth',
    'token_revoked',
]);
let SlackDigestSender = SlackDigestSender_1 = class SlackDigestSender {
    constructor(registry, client, linkService) {
        this.registry = registry;
        this.client = client;
        this.linkService = linkService;
        this.channel = 'slack';
        this.logger = new common_1.Logger(SlackDigestSender_1.name);
    }
    onModuleInit() {
        this.registry.register(this);
    }
    async isLinked(userId) {
        const link = await this.linkService.getLinkByUserId(userId);
        return link !== null;
    }
    async accountIdFor(userId) {
        const link = await this.linkService.getLinkByUserId(userId);
        return link?.defaultAccountId ?? null;
    }
    async send(payload) {
        const link = await this.linkService.getLinkByUserId(payload.userId);
        if (!link) {
            throw new digest_channel_registry_1.DigestUnavailableError('No active Slack link for user');
        }
        try {
            const channelId = await this.client.openDm(link.slackTeamId, link.slackUserId);
            if (payload.audio) {
                try {
                    await this.client.uploadAudio(link.slackTeamId, channelId, payload.audio, payload.text);
                }
                catch (uploadErr) {
                    if (this.isBlocked(uploadErr))
                        throw uploadErr;
                    this.logger.warn(`Slack digest audio upload failed for user ${payload.userId} (${this.errorCode(uploadErr)}); sending text only`);
                    await this.client.sendText(link.slackTeamId, channelId, payload.text);
                }
            }
            else {
                await this.client.sendText(link.slackTeamId, channelId, payload.text);
            }
            return 'sent';
        }
        catch (err) {
            if (this.isBlocked(err)) {
                throw new digest_channel_registry_1.DigestBlockedError('Slack recipient is unreachable');
            }
            throw err;
        }
    }
    isBlocked(err) {
        const code = this.errorCode(err);
        return typeof code === 'string' && BLOCKED_ERROR_CODES.has(code);
    }
    errorCode(err) {
        const code = err?.data?.error;
        return typeof code === 'string' ? code : undefined;
    }
};
exports.SlackDigestSender = SlackDigestSender;
exports.SlackDigestSender = SlackDigestSender = SlackDigestSender_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [digest_channel_registry_1.DigestChannelRegistry,
        slack_client_service_1.SlackClientService,
        slack_link_service_1.SlackLinkService])
], SlackDigestSender);
//# sourceMappingURL=slack-digest.sender.js.map