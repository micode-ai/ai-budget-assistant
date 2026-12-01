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
var SlackClientService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackClientService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const web_api_1 = require("@slack/web-api");
const download_file_1 = require("./helpers/download-file");
const slack_installation_service_1 = require("./slack-installation.service");
let SlackClientService = SlackClientService_1 = class SlackClientService {
    constructor(config, installations) {
        this.installations = installations;
        this.logger = new common_1.Logger(SlackClientService_1.name);
        this.clients = new Map();
        this.botUserIdByToken = new Map();
        this.envBotToken = config.get('SLACK_BOT_TOKEN') || '';
    }
    isConfigured() {
        return Boolean(this.envBotToken);
    }
    async tokenFor(teamId) {
        const installed = await this.installations.getToken(teamId);
        return installed || this.envBotToken;
    }
    clientForToken(token) {
        let c = this.clients.get(token);
        if (!c) {
            c = new web_api_1.WebClient(token);
            this.clients.set(token, c);
        }
        return c;
    }
    async clientFor(teamId) {
        const token = await this.tokenFor(teamId);
        if (!token) {
            this.logger.warn(`No Slack bot token for team ${teamId} — skipping outbound`);
            return null;
        }
        return this.clientForToken(token);
    }
    async getBotUserId(teamId) {
        const installed = await this.installations.getBotUserId(teamId);
        if (installed)
            return installed;
        if (!this.envBotToken)
            return '';
        const cached = this.botUserIdByToken.get(this.envBotToken);
        if (cached)
            return cached;
        try {
            const res = await this.clientForToken(this.envBotToken).auth.test();
            const id = res.user_id || '';
            this.botUserIdByToken.set(this.envBotToken, id);
            return id;
        }
        catch (err) {
            this.logger.error(`auth.test failed: ${err}`);
            return '';
        }
    }
    async sendText(teamId, channel, text) {
        const c = await this.clientFor(teamId);
        if (!c)
            return;
        await c.chat.postMessage({ channel, text, mrkdwn: true });
    }
    async sendButtons(teamId, channel, bodyText, buttons) {
        const c = await this.clientFor(teamId);
        if (!c)
            return undefined;
        const res = await c.chat.postMessage({ channel, text: bodyText, blocks: this.buildButtonBlocks(bodyText, buttons) });
        return res?.ts;
    }
    async sendSelect(teamId, channel, bodyText, actionId, placeholder, options) {
        const c = await this.clientFor(teamId);
        if (!c)
            return;
        await c.chat.postMessage({
            channel,
            text: bodyText,
            blocks: [
                { type: 'section', text: { type: 'mrkdwn', text: bodyText } },
                {
                    type: 'actions',
                    elements: [
                        {
                            type: 'static_select',
                            action_id: actionId,
                            placeholder: { type: 'plain_text', text: placeholder.slice(0, 150) },
                            options: options.slice(0, 100).map((o) => ({
                                text: { type: 'plain_text', text: o.label.slice(0, 75) },
                                value: o.value,
                            })),
                        },
                    ],
                },
            ],
        });
    }
    async postPlaceholder(teamId, channel, text) {
        const c = await this.clientFor(teamId);
        if (!c)
            return undefined;
        try {
            const res = await c.chat.postMessage({ channel, text, mrkdwn: true });
            return res.ts;
        }
        catch (err) {
            this.logger.warn(`postPlaceholder failed: ${err}`);
            return undefined;
        }
    }
    async updateText(teamId, channel, ts, text) {
        const c = await this.clientFor(teamId);
        if (!c)
            return;
        await c.chat.update({ channel, ts, text });
    }
    async updateButtons(teamId, channel, ts, bodyText, buttons) {
        const c = await this.clientFor(teamId);
        if (!c)
            return;
        await c.chat.update({ channel, ts, text: bodyText, blocks: this.buildButtonBlocks(bodyText, buttons) });
    }
    async deleteMessage(teamId, channel, ts) {
        const c = await this.clientFor(teamId);
        if (!c)
            return;
        await c.chat.delete({ channel, ts });
    }
    async replyText(teamId, channel, ts, text) {
        if (ts)
            return this.updateText(teamId, channel, ts, text);
        return this.sendText(teamId, channel, text);
    }
    async replyButtons(teamId, channel, ts, bodyText, buttons) {
        if (ts) {
            await this.updateButtons(teamId, channel, ts, bodyText, buttons);
            return ts;
        }
        return this.sendButtons(teamId, channel, bodyText, buttons);
    }
    async downloadFile(teamId, urlPrivateDownload, mimeType) {
        const token = await this.tokenFor(teamId);
        return (0, download_file_1.downloadSlackFile)(urlPrivateDownload, token, mimeType);
    }
    async openDm(teamId, slackUserId) {
        const c = await this.clientFor(teamId);
        if (!c) {
            throw new Error(`No Slack client available for team ${teamId}`);
        }
        const res = await c.conversations.open({ users: slackUserId });
        const channelId = res.channel?.id;
        if (!channelId) {
            throw new Error('Slack conversations.open returned no channel id');
        }
        return channelId;
    }
    async uploadFile(teamId, channelId, file, filename, text) {
        const c = await this.clientFor(teamId);
        if (!c)
            return;
        await c.files.uploadV2({
            channel_id: channelId,
            file,
            filename,
            initial_comment: text,
        });
    }
    async uploadAudio(teamId, channelId, audio, text) {
        return this.uploadFile(teamId, channelId, audio, 'digest.ogg', text);
    }
    buildButtonBlocks(bodyText, buttons) {
        const rows = Array.isArray(buttons[0]) ? buttons : [buttons];
        return [
            { type: 'section', text: { type: 'mrkdwn', text: bodyText } },
            ...rows.map((row) => ({
                type: 'actions',
                elements: row.map((b) => ({
                    type: 'button',
                    action_id: b.id,
                    value: b.id,
                    text: { type: 'plain_text', text: b.title.slice(0, 75) },
                })),
            })),
        ];
    }
};
exports.SlackClientService = SlackClientService;
exports.SlackClientService = SlackClientService = SlackClientService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        slack_installation_service_1.SlackInstallationService])
], SlackClientService);
//# sourceMappingURL=slack-client.service.js.map