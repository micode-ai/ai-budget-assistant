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
var TelegramBotService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramBotService = void 0;
const bot_commands_1 = require("./helpers/bot-commands");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const telegraf_1 = require("telegraf");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const digest_channel_registry_1 = require("../voice-digest/digest-channel.registry");
const telegram_link_service_1 = require("./telegram-link.service");
const command_handler_1 = require("./handlers/command.handler");
const expense_handler_1 = require("./handlers/expense.handler");
const income_handler_1 = require("./handlers/income.handler");
const chat_handler_1 = require("./handlers/chat.handler");
const voice_handler_1 = require("./handlers/voice.handler");
const photo_handler_1 = require("./handlers/photo.handler");
const category_handler_1 = require("./handlers/category.handler");
const purchase_request_handler_1 = require("./handlers/purchase-request.handler");
const categorize_handler_1 = require("./handlers/categorize.handler");
const group_handler_1 = require("./handlers/group.handler");
const format_telegram_1 = require("./helpers/format-telegram");
const stats_handler_1 = require("./handlers/stats.handler");
let TelegramBotService = TelegramBotService_1 = class TelegramBotService {
    constructor(config, prisma, linkService, commandHandler, expenseHandler, incomeHandler, chatHandler, voiceHandler, photoHandler, categoryHandler, purchaseRequestHandler, categorizeHandler, groupHandler, statsHandler) {
        this.config = config;
        this.prisma = prisma;
        this.linkService = linkService;
        this.commandHandler = commandHandler;
        this.expenseHandler = expenseHandler;
        this.incomeHandler = incomeHandler;
        this.chatHandler = chatHandler;
        this.voiceHandler = voiceHandler;
        this.photoHandler = photoHandler;
        this.categoryHandler = categoryHandler;
        this.purchaseRequestHandler = purchaseRequestHandler;
        this.categorizeHandler = categorizeHandler;
        this.groupHandler = groupHandler;
        this.statsHandler = statsHandler;
        this.logger = new common_1.Logger(TelegramBotService_1.name);
        this.bot = null;
        this.botUsername = '';
        this.webhookSecret = null;
    }
    async onModuleInit() {
        const botToken = this.config.get('TELEGRAM_BOT_TOKEN');
        if (!botToken) {
            this.logger.warn('Telegram bot token not configured — bot will not start');
            return;
        }
        try {
            this.bot = new telegraf_1.Telegraf(botToken);
            const botInfo = await this.bot.telegram.getMe();
            this.botUsername = botInfo.username || '';
            this.logger.log(`Bot username: @${this.botUsername}`);
            this.registerMiddleware();
            this.registerHandlers();
            (0, bot_commands_1.registerCommandMenu)(this.bot.telegram).catch((err) => {
                this.logger.warn(`setMyCommands failed: ${err}`);
            });
            this.bot.catch((err, ctx) => {
                this.logger.error(`Unhandled bot error (update ${ctx.update.update_id}): ${err instanceof Error ? err.stack || err.message : err}`);
            });
            const webhookUrl = this.config.get('TELEGRAM_WEBHOOK_URL');
            if (webhookUrl) {
                const fullUrl = `${webhookUrl}/telegram/webhook`;
                this.webhookSecret = this.config.get('TELEGRAM_WEBHOOK_SECRET') || (0, crypto_1.randomBytes)(32).toString('hex');
                await this.bot.telegram.setWebhook(fullUrl, {
                    secret_token: this.webhookSecret,
                });
                this.logger.log(`Telegram webhook set to ${fullUrl}`);
            }
            else {
                this.bot.launch().catch((err) => {
                    this.logger.error(`Failed to launch bot: ${err}`);
                });
                this.logger.log('Telegram bot started in long-polling mode');
            }
        }
        catch (error) {
            this.logger.error(`Failed to initialize Telegram bot: ${error}`);
        }
    }
    async onModuleDestroy() {
        if (this.bot) {
            const webhookUrl = this.config.get('TELEGRAM_WEBHOOK_URL');
            if (!webhookUrl) {
                this.bot.stop('Module destroy');
            }
        }
    }
    getBotUsername() {
        return this.botUsername;
    }
    async sendDigest(chatId, audio, text) {
        if (!this.bot) {
            throw new digest_channel_registry_1.DigestUnavailableError('Telegram bot is not configured');
        }
        if (audio) {
            await this.bot.telegram.sendVoice(chatId, { source: audio, filename: 'digest.ogg' });
        }
        await this.bot.telegram.sendMessage(chatId, text);
    }
    async sendChartPhoto(chatId, png, caption, replyMarkup) {
        if (!this.bot) {
            throw new Error('Telegram bot is not configured');
        }
        await this.bot.telegram.sendPhoto(chatId, { source: png }, { caption: (0, format_telegram_1.escapeHtml)(caption), parse_mode: 'HTML', reply_markup: replyMarkup });
    }
    async sendChartText(chatId, text) {
        if (!this.bot) {
            throw new Error('Telegram bot is not configured');
        }
        await this.bot.telegram.sendMessage(chatId, text, { parse_mode: 'HTML' });
    }
    verifyWebhookSecret(token) {
        if (!this.webhookSecret || !token)
            return false;
        const a = Buffer.from(token);
        const b = Buffer.from(this.webhookSecret);
        return a.length === b.length && (0, crypto_1.timingSafeEqual)(a, b);
    }
    async handleUpdate(body) {
        if (!this.bot)
            return;
        await this.bot.handleUpdate(body);
    }
    registerMiddleware() {
        if (!this.bot)
            return;
        this.bot.use(async (ctx, next) => {
            const telegramUserId = ctx.from?.id ? String(ctx.from.id) : null;
            if (telegramUserId) {
                const link = await this.linkService.getLink(telegramUserId);
                if (link) {
                    ctx.userState = {
                        userId: link.userId,
                        accountId: link.defaultAccountId,
                        accountRole: link.accountRole,
                        accountName: link.account?.name ?? '',
                        multiAccount: link.multiAccount,
                        conversationId: link.conversationId,
                        currencyCode: link.user.currencyCode,
                        language: link.user.language || 'en',
                        telegramUserId,
                    };
                }
            }
            return next();
        });
    }
    registerHandlers() {
        if (!this.bot)
            return;
        this.bot.command('start', (ctx) => this.commandHandler.handleStart(ctx));
        this.bot.command('link', (ctx) => this.commandHandler.handleLink(ctx));
        this.bot.command('help', (ctx) => this.commandHandler.handleHelp(ctx));
        this.bot.command('unlink', (ctx) => this.commandHandler.handleUnlink(ctx));
        this.bot.command('expense', (ctx) => this.expenseHandler.handle(ctx));
        this.bot.command('income', (ctx) => this.incomeHandler.handle(ctx));
        this.bot.command('account', (ctx) => this.commandHandler.handleAccount(ctx));
        this.bot.command('newchat', (ctx) => this.commandHandler.handleNewChat(ctx));
        this.bot.command('category', (ctx) => this.categoryHandler.handle(ctx));
        this.bot.command('categories', (ctx) => this.categoryHandler.handleList(ctx));
        this.bot.command('usage', (ctx) => this.commandHandler.handleUsage(ctx));
        this.bot.command('categorize', (ctx) => this.categorizeHandler.handle(ctx));
        this.bot.command('digest', (ctx) => this.commandHandler.handleDigest(ctx));
        this.bot.command('group', (ctx) => this.groupHandler.handle(ctx));
        this.bot.command('stats', (ctx) => this.statsHandler.handle(ctx));
        this.bot.on('callback_query', async (ctx) => {
            if (!('data' in ctx.callbackQuery))
                return;
            const data = ctx.callbackQuery.data;
            if (data.startsWith('gp:')) {
                await this.groupHandler.handlePick(ctx, data.slice('gp:'.length));
                return;
            }
            if (data.startsWith('gc:')) {
                await this.groupHandler.handleConfirm(ctx, data.slice('gc:'.length));
                return;
            }
            if (data.startsWith('gx:')) {
                await this.groupHandler.handleCancel(ctx, data.slice('gx:'.length));
                return;
            }
            if (data.startsWith('st:')) {
                await this.statsHandler.handleCallback(ctx, data.slice('st:'.length));
                return;
            }
            if (data.startsWith('sg:')) {
                await this.statsHandler.handleGroupCallback(ctx, data.slice('sg:'.length));
                return;
            }
            if (data.startsWith('account:')) {
                const accountId = data.slice('account:'.length);
                await this.commandHandler.handleAccountCallback(ctx, accountId);
                return;
            }
            if (data.startsWith('ca:')) {
                const shortId = data.slice('ca:'.length);
                await this.chatHandler.handleConfirmCallback(ctx, shortId);
                return;
            }
            if (data.startsWith('ra:')) {
                const shortId = data.slice('ra:'.length);
                await this.chatHandler.handleRejectCallback(ctx, shortId);
                return;
            }
            if (data.startsWith('cat_e:')) {
                const name = data.slice('cat_e:'.length);
                await this.categoryHandler.handleTypeCallback(ctx, 'expense', name);
                return;
            }
            if (data.startsWith('cat_i:')) {
                const name = data.slice('cat_i:'.length);
                await this.categoryHandler.handleTypeCallback(ctx, 'income', name);
                return;
            }
            if (data.startsWith('cat_d:')) {
                const categoryId = data.slice('cat_d:'.length);
                await this.categoryHandler.handleDeleteCallback(ctx, categoryId);
                return;
            }
            if (data.startsWith('receipt_add:')) {
                const receiptId = data.slice('receipt_add:'.length);
                await this.photoHandler.handleReceiptAddCallback(ctx, receiptId);
                return;
            }
            if (data.startsWith('receipt_merge:')) {
                await this.photoHandler.handleReceiptAddCallback(ctx, data.slice('receipt_merge:'.length), 'merge');
                return;
            }
            if (data.startsWith('receipt_keep:')) {
                await this.photoHandler.handleReceiptAddCallback(ctx, data.slice('receipt_keep:'.length), 'keep');
                return;
            }
            if (data.startsWith('receipt_items:')) {
                const receiptId = data.slice('receipt_items:'.length);
                await this.photoHandler.handleItemsCallback(ctx, receiptId);
                return;
            }
            if (data.startsWith('receipt_date:')) {
                const receiptId = data.slice('receipt_date:'.length);
                await this.photoHandler.handleDateCallback(ctx, receiptId);
                return;
            }
            if (data.startsWith('receipt_rescan:')) {
                await this.photoHandler.handleRescanCallback(ctx, data.slice('receipt_rescan:'.length));
                return;
            }
            if (data.startsWith('receipt_rescan_x:')) {
                await this.photoHandler.handleRescanCancelCallback(ctx, data.slice('receipt_rescan_x:'.length));
                return;
            }
            if (data.startsWith('receipt_part:')) {
                const [receiptId, tmpId] = data.slice('receipt_part:'.length).split(':');
                await this.photoHandler.handlePartCallback(ctx, receiptId, tmpId);
                return;
            }
            if (data.startsWith('receipt_new:')) {
                await this.photoHandler.handleNewReceiptCallback(ctx, data.slice('receipt_new:'.length));
                return;
            }
            if (data.startsWith('fuel_log:')) {
                await this.photoHandler.handleFuelLogCallback(ctx, data.slice('fuel_log:'.length));
                return;
            }
            if (data.startsWith('fuel_skip:')) {
                await this.photoHandler.handleFuelSkipCallback(ctx, data.slice('fuel_skip:'.length));
                return;
            }
            if (data.startsWith('receipt_cancel:')) {
                const receiptId = data.slice('receipt_cancel:'.length);
                await this.photoHandler.handleReceiptCancelCallback(ctx, receiptId);
                return;
            }
            if (data.startsWith('pr_approve:') || data.startsWith('pr_reject:')) {
                const colonIdx = data.indexOf(':');
                const action = data.substring(0, colonIdx);
                const requestId = data.substring(colonIdx + 1);
                await this.purchaseRequestHandler.handleCallback(ctx, action, requestId);
                return;
            }
            if (data.startsWith('catz_y:')) {
                await this.categorizeHandler.handleYes(ctx, Number(data.slice('catz_y:'.length)));
                return;
            }
            if (data.startsWith('catz_n:')) {
                await this.categorizeHandler.handleNo(ctx, Number(data.slice('catz_n:'.length)));
                return;
            }
            if (data.startsWith('catz_s:')) {
                await this.categorizeHandler.handleStop(ctx, Number(data.slice('catz_s:'.length)));
                return;
            }
        });
        this.bot.on('voice', (ctx) => this.voiceHandler.handle(ctx));
        this.bot.on('audio', (ctx) => this.voiceHandler.handle(ctx));
        this.bot.on('photo', (ctx) => this.photoHandler.handlePhoto(ctx));
        this.bot.on('document', (ctx) => this.photoHandler.handleDocument(ctx));
        this.bot.on('text', async (ctx) => {
            if (await this.photoHandler.handleItemEditInput(ctx))
                return;
            if (await this.photoHandler.handleFuelOdometerInput(ctx))
                return;
            const handled = await this.photoHandler.handleDateInput(ctx);
            if (handled)
                return;
            return this.chatHandler.handleText(ctx);
        });
    }
};
exports.TelegramBotService = TelegramBotService;
exports.TelegramBotService = TelegramBotService = TelegramBotService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        telegram_link_service_1.TelegramLinkService,
        command_handler_1.CommandHandler,
        expense_handler_1.ExpenseHandler,
        income_handler_1.IncomeHandler,
        chat_handler_1.ChatHandler,
        voice_handler_1.VoiceHandler,
        photo_handler_1.PhotoHandler,
        category_handler_1.CategoryHandler,
        purchase_request_handler_1.PurchaseRequestHandler,
        categorize_handler_1.CategorizeHandler,
        group_handler_1.GroupHandler,
        stats_handler_1.StatsHandler])
], TelegramBotService);
//# sourceMappingURL=telegram-bot.service.js.map