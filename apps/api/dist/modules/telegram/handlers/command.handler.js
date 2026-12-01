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
const telegram_link_service_1 = require("../telegram-link.service");
const prisma_service_1 = require("../../../database/prisma.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const voice_digest_service_1 = require("../../voice-digest/voice-digest.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const telegraf_1 = require("telegraf");
const i18n_1 = require("../helpers/i18n");
const format_telegram_1 = require("../helpers/format-telegram");
const DIGEST_NOW_TTL_SEC = 86400;
const DIGEST_NOW_UNAVAILABLE_OUTCOMES = ['unavailable', 'no_channel', 'failed', 'encrypted'];
let CommandHandler = CommandHandler_1 = class CommandHandler {
    constructor(linkService, prisma, subscriptionsService, voiceDigestService, cache) {
        this.linkService = linkService;
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
        this.voiceDigestService = voiceDigestService;
        this.cache = cache;
        this.logger = new common_1.Logger(CommandHandler_1.name);
    }
    async handleStart(ctx) {
        try {
            const lang = ctx.userState?.language;
            if (ctx.userState) {
                const accountName = await this.getAccountName(ctx.userState.accountId);
                await ctx.reply((0, i18n_1.t)('welcomeBack', lang, { account: accountName }), { parse_mode: 'HTML' });
            }
            else {
                await ctx.reply((0, i18n_1.t)('welcomeNew', lang), { parse_mode: 'HTML' });
            }
        }
        catch (error) {
            this.logger.error(`Error in /start: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleLink(ctx) {
        try {
            const lang = ctx.userState?.language;
            const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text : '';
            const parts = text.split(/\s+/);
            const code = parts[1];
            if (!code) {
                await ctx.reply((0, i18n_1.t)('linkProvideCode', lang), { parse_mode: 'HTML' });
                return;
            }
            const telegramUserId = String(ctx.from.id);
            const telegramUsername = ctx.from.username;
            const result = await this.linkService.redeemCode(code, telegramUserId, telegramUsername);
            if (result.success) {
                const link = await this.prisma.telegramLink.findUnique({
                    where: { telegramUserId, isActive: true },
                    include: { user: { select: { language: true } } },
                });
                const userLang = link?.user?.language || lang;
                const message = `${(0, i18n_1.t)('linkSuccess', userLang)}\n\n${(0, i18n_1.t)('digestOffer', userLang, { command: '/digest on' })}`;
                await ctx.reply(message, { parse_mode: 'HTML' });
            }
            else {
                await ctx.reply(`❌ ${result.error}`);
            }
        }
        catch (error) {
            this.logger.error(`Error in /link: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleUnlink(ctx) {
        try {
            const lang = ctx.userState?.language;
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('notLinked', lang));
                return;
            }
            const success = await this.linkService.unlinkByTelegramId(ctx.userState.telegramUserId);
            if (success) {
                await ctx.reply((0, i18n_1.t)('unlinkSuccess', lang), { parse_mode: 'HTML' });
            }
            else {
                await ctx.reply((0, i18n_1.t)('notLinked', lang));
            }
        }
        catch (error) {
            this.logger.error(`Error in /unlink: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleAccount(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply('Please link your account first. Use /link <code>.');
                return;
            }
            const memberships = await this.prisma.accountMember.findMany({
                where: { userId: ctx.userState.userId },
                include: { account: { select: { id: true, name: true, currencyCode: true } } },
            });
            const lang = ctx.userState?.language;
            if (memberships.length === 0) {
                await ctx.reply((0, i18n_1.t)('notLinked', lang));
                return;
            }
            if (memberships.length === 1) {
                await ctx.reply((0, i18n_1.t)('oneAccount', lang, { name: memberships[0].account.name }), { parse_mode: 'HTML' });
                return;
            }
            const buttons = memberships.map((m) => {
                const active = m.account.id === ctx.userState.accountId ? ' ✓' : '';
                return [telegraf_1.Markup.button.callback(`${m.account.name} (${m.account.currencyCode})${active}`, `account:${m.account.id}`)];
            });
            const current = memberships.find((m) => m.account.id === ctx.userState.accountId)?.account.name;
            await ctx.reply(current ? (0, i18n_1.t)('currentAccountChoose', lang, { name: (0, format_telegram_1.escapeHtml)(current) }) : (0, i18n_1.t)('chooseAccount', lang), { parse_mode: 'HTML', ...telegraf_1.Markup.inlineKeyboard(buttons) });
        }
        catch (error) {
            this.logger.error(`Error in /account: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleAccountCallback(ctx, accountId) {
        try {
            if (!ctx.userState)
                return;
            const membership = await this.prisma.accountMember.findFirst({
                where: { userId: ctx.userState.userId, accountId },
                include: { account: { select: { name: true } } },
            });
            if (!membership) {
                await ctx.answerCbQuery((0, i18n_1.t)('somethingWrong', ctx.userState.language));
                return;
            }
            await this.linkService.updateDefaultAccount(ctx.userState.telegramUserId, accountId);
            await ctx.answerCbQuery(membership.account.name);
            await ctx.editMessageText((0, i18n_1.t)('activeAccount', ctx.userState.language, { name: membership.account.name }), { parse_mode: 'HTML' });
        }
        catch (error) {
            this.logger.error(`Error in account callback: ${error}`);
            await ctx.answerCbQuery((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleNewChat(ctx) {
        try {
            const lang = ctx.userState?.language;
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', lang), { parse_mode: 'HTML' });
                return;
            }
            await this.linkService.resetConversation(ctx.userState.telegramUserId);
            await ctx.reply((0, i18n_1.t)('newChatStarted', lang));
        }
        catch (error) {
            this.logger.error(`Error in /newchat: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleUsage(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
                return;
            }
            const stats = await this.subscriptionsService.getUsageStats(ctx.userState.userId);
            const now = new Date();
            const details = await this.subscriptionsService.getUsageDetails(ctx.userState.userId, now.getMonth() + 1, now.getFullYear());
            const lang = ctx.userState.language;
            const limitStr = stats.aiRequestsLimit === -1 ? '∞' : String(stats.aiRequestsLimit);
            let message = `${(0, i18n_1.t)('usageTitle', lang)}\n\n`;
            message += `<b>${(0, i18n_1.t)('used', lang)}:</b> ${stats.aiRequestsUsed} / ${limitStr}\n`;
            message += `<b>${(0, i18n_1.t)('tier', lang)}:</b> ${stats.tier}\n`;
            if (details.summary.length > 0) {
                message += `\n<b>${(0, i18n_1.t)('breakdown', lang)}:</b>\n`;
                for (const item of details.summary) {
                    message += `  • ${item.feature}: ${item.count}× (${item.totalCost} credits)\n`;
                }
            }
            if (stats.resetAt) {
                const resetDate = new Date(stats.resetAt);
                message += `\n<i>${(0, i18n_1.t)('resets', lang)}: ${resetDate.toLocaleDateString()}</i>`;
            }
            await ctx.reply(message, { parse_mode: 'HTML' });
        }
        catch (error) {
            this.logger.error(`Error in /usage: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleDigest(ctx) {
        try {
            const lang = ctx.userState?.language;
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', lang), { parse_mode: 'HTML' });
                return;
            }
            const userId = ctx.userState.userId;
            const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text : '';
            const sub = text.split(/\s+/)[1]?.toLowerCase() ?? '';
            if (sub === 'on') {
                await this.voiceDigestService.enableFrom(userId, 'telegram');
                const settings = await this.voiceDigestService.getSettings(userId);
                const day = (0, i18n_1.t)(`weekday${settings.day}`, lang);
                const hour = `${String(settings.hour).padStart(2, '0')}:00`;
                await ctx.reply((0, i18n_1.t)('digestOn', lang, { day, hour }), { parse_mode: 'HTML' });
                return;
            }
            if (sub === 'off') {
                await this.voiceDigestService.disable(userId);
                await ctx.reply((0, i18n_1.t)('digestOff', lang), { parse_mode: 'HTML' });
                return;
            }
            if (sub === 'now') {
                const taken = await this.cache.setIfAbsent(`vd:now:${userId}`, DIGEST_NOW_TTL_SEC);
                if (!taken) {
                    await ctx.reply((0, i18n_1.t)('digestNowLimit', lang), { parse_mode: 'HTML' });
                    return;
                }
                await ctx.reply((0, i18n_1.t)('digestPreparing', lang), { parse_mode: 'HTML' });
                this.voiceDigestService
                    .runForUser(userId, { force: true, channel: 'telegram', preview: true })
                    .then(async (outcome) => {
                    if (outcome === 'empty') {
                        await ctx.reply((0, i18n_1.t)('digestEmpty', lang), { parse_mode: 'HTML' });
                    }
                    else if (DIGEST_NOW_UNAVAILABLE_OUTCOMES.includes(outcome)) {
                        await ctx.reply((0, i18n_1.t)('digestUnavailable', lang), { parse_mode: 'HTML' });
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'CommandHandler.handleDigest'));
                return;
            }
        }
        catch (error) {
            this.logger.error(`Error in /digest: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleHelp(ctx) {
        try {
            await ctx.reply((0, i18n_1.t)('helpText', ctx.userState?.language), { parse_mode: 'HTML' });
        }
        catch (error) {
            this.logger.error(`Error in /help: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async getAccountName(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { name: true },
        });
        return account?.name || 'Unknown';
    }
};
exports.CommandHandler = CommandHandler;
exports.CommandHandler = CommandHandler = CommandHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [telegram_link_service_1.TelegramLinkService,
        prisma_service_1.PrismaService,
        usage_tracking_service_1.UsageTrackingService,
        voice_digest_service_1.VoiceDigestService,
        cache_service_1.CacheService])
], CommandHandler);
//# sourceMappingURL=command.handler.js.map