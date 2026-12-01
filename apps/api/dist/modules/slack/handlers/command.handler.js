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
var CommandHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandHandler = void 0;
const common_1 = require("@nestjs/common");
const slack_link_service_1 = require("../slack-link.service");
const slack_client_service_1 = require("../slack-client.service");
const prisma_service_1 = require("../../../database/prisma.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const voice_digest_service_1 = require("../../voice-digest/voice-digest.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const i18n_1 = require("../helpers/i18n");
const DIGEST_NOW_TTL_SEC = 86400;
const DIGEST_NOW_UNAVAILABLE_OUTCOMES = ['unavailable', 'no_channel', 'failed', 'encrypted'];
let CommandHandler = CommandHandler_1 = class CommandHandler {
    constructor(linkService, slackClient, prisma, subscriptionsService, voiceDigestService, cache) {
        this.linkService = linkService;
        this.slackClient = slackClient;
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
        this.voiceDigestService = voiceDigestService;
        this.cache = cache;
        this.logger = new common_1.Logger(CommandHandler_1.name);
    }
    async handleLink(slackUserId, slackTeamId, code, channel, profileName) {
        try {
            if (!code || code.trim().length === 0) {
                await this.slackClient.sendText(slackTeamId, channel, (0, i18n_1.t)('linkProvideCode', 'en'));
                return;
            }
            const result = await this.linkService.redeemCode(code.trim(), slackUserId, slackTeamId, profileName);
            if (result.success) {
                const link = await this.linkService.getLink(slackUserId);
                const lang = link?.user?.language || 'en';
                const message = `${(0, i18n_1.t)('linkSuccess', lang)}\n\n${(0, i18n_1.t)('digestOffer', lang, { command: 'digest on' })}`;
                await this.slackClient.sendText(slackTeamId, channel, message);
            }
            else {
                await this.slackClient.sendText(slackTeamId, channel, `❌ ${result.error}`);
            }
        }
        catch (error) {
            this.logger.error(`Error in handleLink: ${error}`);
            await this.slackClient.sendText(slackTeamId, channel, (0, i18n_1.t)('somethingWrong', 'en'));
        }
    }
    async handleHelp(userState) {
        try {
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('helpText', userState.language));
        }
        catch (error) {
            this.logger.error(`Error in handleHelp: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleDigest(args, userState) {
        try {
            const lang = userState.language;
            const userId = userState.userId;
            const teamId = userState.slackTeamId;
            const channel = userState.channel;
            const sub = args.trim().toLowerCase();
            if (sub === 'on') {
                await this.voiceDigestService.enableFrom(userId, 'slack');
                const settings = await this.voiceDigestService.getSettings(userId);
                const day = (0, i18n_1.t)(`weekday${settings.day}`, lang);
                const hour = `${String(settings.hour).padStart(2, '0')}:00`;
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('digestOn', lang, { day, hour }));
                return;
            }
            if (sub === 'off') {
                await this.voiceDigestService.disable(userId);
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('digestOff', lang));
                return;
            }
            if (sub === 'now') {
                const taken = await this.cache.setIfAbsent(`vd:now:${userId}`, DIGEST_NOW_TTL_SEC);
                if (!taken) {
                    await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('digestNowLimit', lang));
                    return;
                }
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('digestPreparing', lang));
                this.voiceDigestService
                    .runForUser(userId, { force: true, channel: 'slack', preview: true })
                    .then(async (outcome) => {
                    if (outcome === 'empty') {
                        await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('digestEmpty', lang));
                    }
                    else if (DIGEST_NOW_UNAVAILABLE_OUTCOMES.includes(outcome)) {
                        await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('digestUnavailable', lang));
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'CommandHandler.handleDigest'));
                return;
            }
        }
        catch (error) {
            this.logger.error(`Error in handleDigest: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleUnlink(userState) {
        try {
            const success = await this.linkService.unlinkByUserId(userState.userId);
            if (success) {
                await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('unlinkSuccess', userState.language));
            }
            else {
                await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('notLinked', userState.language));
            }
        }
        catch (error) {
            this.logger.error(`Error in handleUnlink: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleAccount(userState) {
        try {
            const memberships = await this.prisma.accountMember.findMany({
                where: { userId: userState.userId },
                include: { account: { select: { id: true, name: true, currencyCode: true } } },
            });
            const lang = userState.language;
            const teamId = userState.slackTeamId;
            if (memberships.length === 0) {
                await this.slackClient.sendText(teamId, userState.channel, (0, i18n_1.t)('notLinked', lang));
                return;
            }
            if (memberships.length === 1) {
                await this.slackClient.sendText(teamId, userState.channel, (0, i18n_1.t)('oneAccount', lang, { name: memberships[0].account.name }));
                return;
            }
            const shown = memberships.slice(0, 23);
            const overflow = memberships.slice(23);
            const currentName = memberships.find((m) => m.account.id === userState.accountId)?.account.name;
            await this.slackClient.sendButtons(teamId, userState.channel, currentName ? (0, i18n_1.t)('currentAccountChoose', lang, { name: currentName }) : (0, i18n_1.t)('chooseAccount', lang), shown.map((m) => ({
                id: `account:${m.account.id}`,
                title: m.account.name,
            })));
            if (overflow.length > 0) {
                const overflowNames = overflow.map((m) => m.account.name).join(', ');
                await this.slackClient.sendText(teamId, userState.channel, `_Also: ${overflowNames}_`);
            }
        }
        catch (error) {
            this.logger.error(`Error in handleAccount: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleNewChat(userState) {
        try {
            await this.linkService.resetConversation(userState.slackUserId);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('newChatStarted', userState.language));
        }
        catch (error) {
            this.logger.error(`Error in handleNewChat: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleUsage(userState) {
        try {
            const stats = await this.subscriptionsService.getUsageStats(userState.userId);
            const now = new Date();
            const details = await this.subscriptionsService.getUsageDetails(userState.userId, now.getMonth() + 1, now.getFullYear());
            const lang = userState.language;
            const limitStr = stats.aiRequestsLimit === -1 ? '∞' : String(stats.aiRequestsLimit);
            let message = `${(0, i18n_1.t)('usageTitle', lang)}\n\n`;
            message += `*${(0, i18n_1.t)('used', lang)}:* ${stats.aiRequestsUsed} / ${limitStr}\n`;
            message += `*${(0, i18n_1.t)('tier', lang)}:* ${stats.tier}\n`;
            if (details.summary.length > 0) {
                message += `\n*${(0, i18n_1.t)('breakdown', lang)}:*\n`;
                for (const item of details.summary) {
                    message += `  • ${item.feature}: ${item.count}× (${item.totalCost} credits)\n`;
                }
            }
            if (stats.resetAt) {
                const resetDate = new Date(stats.resetAt);
                message += `\n_${(0, i18n_1.t)('resets', lang)}: ${resetDate.toLocaleDateString()}_`;
            }
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, message);
        }
        catch (error) {
            this.logger.error(`Error in handleUsage: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleAccountCallback(accountId, userState) {
        try {
            await this.linkService.updateDefaultAccount(userState.slackUserId, accountId);
            const membership = await this.prisma.accountMember.findFirst({
                where: { userId: userState.userId, accountId },
                include: { account: { select: { name: true } } },
            });
            const name = membership?.account?.name ?? accountId;
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('activeAccount', userState.language, { name }));
        }
        catch (error) {
            this.logger.error(`Error in handleAccountCallback: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
};
exports.CommandHandler = CommandHandler;
exports.CommandHandler = CommandHandler = CommandHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [slack_link_service_1.SlackLinkService,
        slack_client_service_1.SlackClientService,
        prisma_service_1.PrismaService,
        usage_tracking_service_1.UsageTrackingService,
        voice_digest_service_1.VoiceDigestService,
        cache_service_1.CacheService])
], CommandHandler);
//# sourceMappingURL=command.handler.js.map