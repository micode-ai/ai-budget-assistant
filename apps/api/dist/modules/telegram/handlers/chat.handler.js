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
var ChatHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatHandler = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const crypto_1 = require("crypto");
const chat_service_1 = require("../../ai/services/chat.service");
const prisma_service_1 = require("../../../database/prisma.service");
const telegram_link_service_1 = require("../telegram-link.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const format_telegram_1 = require("../helpers/format-telegram");
const bot_account_1 = require("../../../common/utils/bot-account");
const i18n_1 = require("../helpers/i18n");
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const PENDING_ACTION_TTL_SEC = 1800;
const pendingActionKey = (shortId) => `telegram:pa:${shortId}`;
let ChatHandler = ChatHandler_1 = class ChatHandler {
    constructor(chatService, linkService, prisma, subscriptionsService, cache, chartDelivery) {
        this.chatService = chatService;
        this.linkService = linkService;
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
        this.cache = cache;
        this.chartDelivery = chartDelivery;
        this.logger = new common_1.Logger(ChatHandler_1.name);
    }
    async handleText(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
                return;
            }
            const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text : '';
            if (!text)
                return;
            await ctx.sendChatAction('typing');
            await this.processMessage(ctx, text);
        }
        catch (error) {
            this.logger.error(`Error in chat handler: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async processMessage(ctx, messageText) {
        const { userId, accountId, conversationId, telegramUserId } = ctx.userState;
        let effectiveAccountId = accountId;
        let effectiveAccountName = null;
        let fromMessage = false;
        let footerName = ctx.userState.accountName ?? '';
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
            const resolved = (0, bot_account_1.resolveAccountFromMessage)(messageText, accounts, accountId);
            effectiveAccountId = resolved.resolvedAccountId;
            effectiveAccountName = resolved.resolvedAccountName;
            fromMessage = resolved.wasOverridden;
            footerName = accounts.find((a) => a.id === effectiveAccountId)?.name ?? footerName;
        }
        const footer = (0, bot_account_1.accountFooter)(i18n_1.t, ctx.userState?.language, { name: footerName, multiAccount: memberships.length > 1, fromMessage }, format_telegram_1.escapeHtml);
        try {
            await this.subscriptionsService.trackAiUsage(userId, 'chat', 1.0, effectiveAccountId);
        }
        catch (e) {
            if (e instanceof common_1.ForbiddenException) {
                await ctx.reply((0, i18n_1.t)('aiLimitReached', ctx.userState?.language));
                return;
            }
            throw e;
        }
        const response = await this.chatService.chat(userId, messageText, conversationId || undefined, effectiveAccountId, effectiveAccountName, undefined, undefined, undefined, undefined, { supportsChartAttachments: true });
        if (response.conversationId && response.conversationId !== conversationId) {
            await this.linkService.updateConversationId(telegramUserId, response.conversationId);
        }
        if (response.pendingAction) {
            const { id: actionId } = response.pendingAction;
            const shortId = (0, crypto_1.randomUUID)().slice(0, 8);
            await this.cache.set(pendingActionKey(shortId), { conversationId: response.conversationId, actionId, accountId: effectiveAccountId, accountName: footerName }, PENDING_ACTION_TTL_SEC);
            const callbackConfirm = `ca:${shortId}`;
            const callbackReject = `ra:${shortId}`;
            const messageHtml = (0, format_telegram_1.markdownToTelegramHtml)(response.message) + footer;
            await ctx.reply(messageHtml, {
                parse_mode: 'HTML',
                ...telegraf_1.Markup.inlineKeyboard([
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('confirm', ctx.userState?.language), callbackConfirm),
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('cancel', ctx.userState?.language), callbackReject),
                ]),
            });
            return;
        }
        const messageHtml = (0, format_telegram_1.markdownToTelegramHtml)(response.message);
        await ctx.reply(messageHtml, { parse_mode: 'HTML' });
        if (response.attachment?.kind === 'chart') {
            await this.chartDelivery.deliver('telegram', String(ctx.chat?.id ?? telegramUserId), userId, effectiveAccountId, response.attachment.request, ctx.userState.language);
        }
    }
    async handleConfirmCallback(ctx, shortId) {
        try {
            if (!ctx.userState) {
                await ctx.answerCbQuery('Session expired. Please send a new message.');
                return;
            }
            const actionData = await this.cache.get(pendingActionKey(shortId));
            if (!actionData) {
                await ctx.answerCbQuery('Action expired. Please send a new message.');
                return;
            }
            await ctx.answerCbQuery('Processing...');
            try {
                await this.subscriptionsService.trackAiUsage(ctx.userState.userId, 'chat', 0.5, actionData.accountId ?? ctx.userState.accountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await ctx.answerCbQuery('AI request limit reached.');
                    return;
                }
                throw e;
            }
            const result = await this.chatService.confirmAction(ctx.userState.userId, actionData.conversationId, actionData.actionId, actionData.accountId ?? ctx.userState.accountId);
            await this.cache.del(pendingActionKey(shortId));
            const html = (0, format_telegram_1.markdownToTelegramHtml)(result.message) +
                (0, bot_account_1.accountFooter)(i18n_1.t, ctx.userState.language, { name: actionData.accountName ?? '', multiAccount: !!ctx.userState.multiAccount }, format_telegram_1.escapeHtml);
            await ctx.editMessageText(html, { parse_mode: 'HTML' });
        }
        catch (error) {
            this.logger.error(`Error confirming action: ${error}`);
            await ctx.answerCbQuery('Failed to confirm. Please try again.');
        }
    }
    async handleRejectCallback(ctx, shortId) {
        try {
            if (!ctx.userState) {
                await ctx.answerCbQuery('Session expired.');
                return;
            }
            const actionData = await this.cache.get(pendingActionKey(shortId));
            if (!actionData) {
                await ctx.answerCbQuery('Action expired.');
                return;
            }
            await ctx.answerCbQuery('Cancelled.');
            const result = await this.chatService.rejectAction(ctx.userState.userId, actionData.conversationId, actionData.actionId, undefined, actionData.accountId ?? ctx.userState.accountId);
            await this.cache.del(pendingActionKey(shortId));
            const html = (0, format_telegram_1.markdownToTelegramHtml)(result.message);
            await ctx.editMessageText(html, { parse_mode: 'HTML' });
        }
        catch (error) {
            this.logger.error(`Error rejecting action: ${error}`);
            await ctx.answerCbQuery('Failed to cancel.');
        }
    }
};
exports.ChatHandler = ChatHandler;
exports.ChatHandler = ChatHandler = ChatHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chat_service_1.ChatService,
        telegram_link_service_1.TelegramLinkService,
        prisma_service_1.PrismaService,
        usage_tracking_service_1.UsageTrackingService,
        cache_service_1.CacheService,
        chart_delivery_service_1.ChartDeliveryService])
], ChatHandler);
//# sourceMappingURL=chat.handler.js.map