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
var ChatHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatHandler = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = require("ioredis");
const crypto_1 = require("crypto");
const chat_service_1 = require("../../ai/services/chat.service");
const slack_link_service_1 = require("../slack-link.service");
const prisma_service_1 = require("../../../database/prisma.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const slack_client_service_1 = require("../slack-client.service");
const format_slack_1 = require("../helpers/format-slack");
const bot_account_1 = require("../../../common/utils/bot-account");
const i18n_1 = require("../helpers/i18n");
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const types_1 = require("../types");
let ChatHandler = ChatHandler_1 = class ChatHandler {
    constructor(chatService, linkService, prisma, subscriptionsService, slackClient, redis, chartDelivery) {
        this.chatService = chatService;
        this.linkService = linkService;
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
        this.slackClient = slackClient;
        this.redis = redis;
        this.chartDelivery = chartDelivery;
        this.logger = new common_1.Logger(ChatHandler_1.name);
    }
    async handleText(text, userState, placeholderTs) {
        let ts = placeholderTs;
        try {
            const { userId, accountId, conversationId, channel, language } = userState;
            const teamId = userState.slackTeamId;
            let effectiveAccountId = accountId;
            let effectiveAccountName = null;
            let fromMessage = false;
            let footerName = userState.accountName ?? '';
            const memberships = await this.prisma.accountMember.findMany({
                where: { userId },
                include: { account: { select: { id: true, name: true, currencyCode: true } } },
            });
            if (memberships.length > 1) {
                const accounts = memberships.map((m) => ({
                    id: m.account.id,
                    name: m.account.name,
                    currencyCode: m.account.currencyCode,
                }));
                const resolved = (0, bot_account_1.resolveAccountFromMessage)(text, accounts, accountId);
                effectiveAccountId = resolved.resolvedAccountId;
                effectiveAccountName = resolved.resolvedAccountName;
                fromMessage = resolved.wasOverridden;
                footerName = accounts.find((a) => a.id === effectiveAccountId)?.name ?? footerName;
            }
            const footer = (0, bot_account_1.accountFooter)(i18n_1.t, language, { name: footerName, multiAccount: memberships.length > 1, fromMessage });
            if (!ts) {
                ts = await this.slackClient.postPlaceholder(teamId, channel, (0, i18n_1.t)('thinking', language));
            }
            try {
                await this.subscriptionsService.trackAiUsage(userId, 'chat', 1.0, effectiveAccountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await this.slackClient.replyText(teamId, channel, ts, (0, i18n_1.t)('aiLimitReached', language));
                    return;
                }
                throw e;
            }
            const response = (await this.chatService.chat(userId, text, conversationId || undefined, effectiveAccountId, effectiveAccountName, undefined, undefined, undefined, undefined, { supportsChartAttachments: true }));
            if (response.conversationId && response.conversationId !== conversationId) {
                await this.linkService.updateConversationId(userState.slackUserId, response.conversationId);
            }
            if (response.pendingAction) {
                const { id: actionId } = response.pendingAction;
                const shortId = (0, crypto_1.randomUUID)().slice(0, 8);
                await this.redis.set(`slack:pa:${shortId}`, JSON.stringify({ conversationId: response.conversationId, actionId, accountId: effectiveAccountId, accountName: footerName }), 'EX', 1800);
                await this.slackClient.replyButtons(teamId, channel, ts, (0, format_slack_1.markdownToSlack)(response.message) + footer, [
                    { id: `ca:${shortId}`, title: (0, i18n_1.t)('confirm', language) },
                    { id: `ra:${shortId}`, title: (0, i18n_1.t)('cancel', language) },
                ]);
                return;
            }
            await this.slackClient.replyText(teamId, channel, ts, (0, format_slack_1.markdownToSlack)(response.message));
            if (response.attachment?.kind === 'chart') {
                await this.chartDelivery.deliver('slack', `${teamId}:${channel}`, userId, effectiveAccountId, response.attachment.request, language);
            }
        }
        catch (error) {
            this.logger.error(`Error in ChatHandler.handleText: ${error}`);
            await this.slackClient.replyText(userState.slackTeamId, userState.channel, ts, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleConfirmCallback(shortId, userState) {
        try {
            const { channel, language, userId, accountId } = userState;
            const teamId = userState.slackTeamId;
            const raw = await this.redis.get(`slack:pa:${shortId}`);
            if (!raw) {
                await this.slackClient.sendText(teamId, channel, `${(0, i18n_1.t)('cancelled', language)} Action expired.`);
                return;
            }
            const pending = JSON.parse(raw);
            const { conversationId, actionId } = pending;
            const targetAccountId = pending.accountId ?? accountId;
            try {
                await this.subscriptionsService.trackAiUsage(userId, 'chat', 0.5, targetAccountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('aiLimitReached', language));
                    return;
                }
                throw e;
            }
            const result = await this.chatService.confirmAction(userId, conversationId, actionId, targetAccountId);
            await this.redis.del(`slack:pa:${shortId}`);
            await this.slackClient.sendText(teamId, channel, (0, format_slack_1.markdownToSlack)(result.message) +
                (0, bot_account_1.accountFooter)(i18n_1.t, language, { name: pending.accountName ?? '', multiAccount: !!userState.multiAccount }));
        }
        catch (error) {
            this.logger.error(`Error in ChatHandler.handleConfirmCallback: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleRejectCallback(shortId, userState) {
        try {
            const { channel, language, userId, accountId } = userState;
            const teamId = userState.slackTeamId;
            const raw = await this.redis.get(`slack:pa:${shortId}`);
            if (!raw) {
                await this.slackClient.sendText(teamId, channel, `${(0, i18n_1.t)('cancelled', language)} Action expired.`);
                return;
            }
            const { conversationId, actionId, accountId: pendingAccountId } = JSON.parse(raw);
            const result = await this.chatService.rejectAction(userId, conversationId, actionId, undefined, pendingAccountId ?? accountId);
            await this.redis.del(`slack:pa:${shortId}`);
            await this.slackClient.sendText(teamId, channel, (0, format_slack_1.markdownToSlack)(result.message));
        }
        catch (error) {
            this.logger.error(`Error in ChatHandler.handleRejectCallback: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
};
exports.ChatHandler = ChatHandler;
exports.ChatHandler = ChatHandler = ChatHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Inject)(types_1.SLACK_REDIS)),
    __metadata("design:paramtypes", [chat_service_1.ChatService,
        slack_link_service_1.SlackLinkService,
        prisma_service_1.PrismaService,
        usage_tracking_service_1.UsageTrackingService,
        slack_client_service_1.SlackClientService,
        ioredis_1.default,
        chart_delivery_service_1.ChartDeliveryService])
], ChatHandler);
//# sourceMappingURL=chat.handler.js.map