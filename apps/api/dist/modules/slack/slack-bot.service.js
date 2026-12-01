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
var SlackBotService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackBotService = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = require("ioredis");
const slack_link_service_1 = require("./slack-link.service");
const slack_client_service_1 = require("./slack-client.service");
const command_handler_1 = require("./handlers/command.handler");
const chat_handler_1 = require("./handlers/chat.handler");
const expense_handler_1 = require("./handlers/expense.handler");
const income_handler_1 = require("./handlers/income.handler");
const category_handler_1 = require("./handlers/category.handler");
const voice_handler_1 = require("./handlers/voice.handler");
const photo_handler_1 = require("./handlers/photo.handler");
const categorize_handler_1 = require("./handlers/categorize.handler");
const group_handler_1 = require("./handlers/group.handler");
const stats_handler_1 = require("./handlers/stats.handler");
const parse_command_1 = require("./helpers/parse-command");
const i18n_1 = require("./helpers/i18n");
const types_1 = require("./types");
let SlackBotService = SlackBotService_1 = class SlackBotService {
    constructor(linkService, client, commandHandler, chatHandler, expenseHandler, incomeHandler, categoryHandler, voiceHandler, photoHandler, categorizeHandler, redis, groupHandler, statsHandler) {
        this.linkService = linkService;
        this.client = client;
        this.commandHandler = commandHandler;
        this.chatHandler = chatHandler;
        this.expenseHandler = expenseHandler;
        this.incomeHandler = incomeHandler;
        this.categoryHandler = categoryHandler;
        this.voiceHandler = voiceHandler;
        this.photoHandler = photoHandler;
        this.categorizeHandler = categorizeHandler;
        this.redis = redis;
        this.groupHandler = groupHandler;
        this.statsHandler = statsHandler;
        this.logger = new common_1.Logger(SlackBotService_1.name);
    }
    async handleEvent(body) {
        const event = body.event;
        if (!event || event.type !== 'message')
            return;
        if (event.bot_id)
            return;
        if (event.subtype && event.subtype !== 'file_share')
            return;
        const botUserId = await this.client.getBotUserId(body.team_id);
        if (event.user && botUserId && event.user === botUserId)
            return;
        if (!event.user || !event.channel)
            return;
        const setOk = await this.redis.set(`slack:msg:${body.event_id}`, '1', 'EX', 86400, 'NX');
        if (setOk !== 'OK') {
            this.logger.debug(`Duplicate inbound dropped: ${body.event_id}`);
            return;
        }
        const userState = await this.resolveUserState(event.user, body.team_id, event.channel);
        if (userState)
            void this.linkService.updateLastInbound(event.user);
        try {
            await this.dispatchMessage(event, body.team_id, userState);
        }
        catch (err) {
            this.logger.error(`Handler crash on event ${body.event_id}: ${err instanceof Error ? err.stack || err.message : err}`);
            try {
                await this.client.sendText(body.team_id, event.channel, (0, i18n_1.t)('somethingWrong', userState?.language));
            }
            catch {
            }
        }
    }
    async handleInteractivity(payload) {
        if (payload.type !== 'block_actions')
            return;
        const action = payload.actions?.[0];
        if (!action)
            return;
        const channelId = payload.channel?.id;
        if (!channelId)
            return;
        const teamId = payload.user.team_id;
        const userState = await this.resolveUserState(payload.user.id, teamId, channelId);
        if (!userState) {
            await this.client.sendText(teamId, channelId, (0, i18n_1.t)('linkFirst'));
            return;
        }
        try {
            const actionId = action.selected_option ? `${action.action_id}:${action.selected_option.value}` : action.action_id;
            await this.routeCallback(actionId, userState);
        }
        catch (err) {
            this.logger.error(`Interactivity crash: ${err instanceof Error ? err.stack || err.message : err}`);
        }
    }
    async resolveUserState(slackUserId, teamId, channel) {
        const link = await this.linkService.getLink(slackUserId);
        if (!link)
            return undefined;
        return {
            userId: link.userId,
            accountId: link.defaultAccountId,
            accountRole: link.accountRole,
            accountName: link.account?.name ?? '',
            multiAccount: link.multiAccount,
            conversationId: link.conversationId,
            currencyCode: link.user.currencyCode,
            language: link.user.language || 'en',
            slackUserId,
            slackTeamId: teamId,
            channel,
        };
    }
    async dispatchMessage(event, teamId, userState) {
        const channel = event.channel;
        const file = event.files?.[0];
        if (file) {
            if (!userState) {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('linkFirst'));
                return;
            }
            const ft = (file.filetype || file.mimetype || '').toLowerCase();
            if (file.mimetype.startsWith('audio/') || ft.includes('mp3') || ft.includes('m4a') || ft.includes('wav') || ft.includes('ogg')) {
                await this.voiceHandler.handle(file, userState);
                return;
            }
            if (file.mimetype.startsWith('image/')) {
                const images = (event.files ?? []).filter((f) => f.mimetype?.startsWith('image/'));
                await this.photoHandler.handleImages(images, userState);
                return;
            }
            if (file.mimetype === 'application/pdf') {
                await this.photoHandler.handleDocument(file, userState);
                return;
            }
        }
        const text = event.text?.trim();
        if (!text)
            return;
        const parsed = (0, parse_command_1.parseCommand)(text);
        if (parsed?.command === 'link') {
            await this.commandHandler.handleLink(event.user, teamId, parsed.args, channel);
            return;
        }
        if (!userState) {
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('linkFirst'));
            return;
        }
        if (await this.photoHandler.handleItemEditInput(text, userState))
            return;
        if (await this.photoHandler.handleFuelOdometerInput(text, userState))
            return;
        const consumed = await this.photoHandler.handleDateInput(text, userState);
        if (consumed)
            return;
        if (parsed) {
            switch (parsed.command) {
                case 'expense': return this.expenseHandler.handle(parsed.args, userState);
                case 'income': return this.incomeHandler.handle(parsed.args, userState);
                case 'help': return this.commandHandler.handleHelp(userState);
                case 'unlink': return this.commandHandler.handleUnlink(userState);
                case 'account':
                case 'menu': return this.commandHandler.handleAccount(userState);
                case 'newchat': return this.commandHandler.handleNewChat(userState);
                case 'usage': return this.commandHandler.handleUsage(userState);
                case 'category': return this.categoryHandler.handle(parsed.args, userState);
                case 'categories': return this.categoryHandler.handleList(userState);
                case 'categorize': return this.categorizeHandler.handle(userState);
                case 'digest': return this.commandHandler.handleDigest(parsed.args, userState);
                case 'stats': return this.statsHandler.handle(userState);
                case 'group': return this.groupHandler.handle(parsed.args, event.ts, userState);
            }
        }
        await this.chatHandler.handleText(text, userState);
    }
    async routeCallback(actionId, userState) {
        if (/^st_\d+_\d+$/.test(actionId))
            return this.statsHandler.handleCallback(actionId.slice(3), userState);
        if (/^sg_\d+_\d+_\d+$/.test(actionId))
            return this.statsHandler.handleGroupCallback(actionId.slice(3), userState);
        const sepIdx = actionId.indexOf(':');
        if (sepIdx < 0) {
            this.logger.warn(`Callback id missing ':' separator: ${actionId}`);
            return;
        }
        const prefix = actionId.slice(0, sepIdx);
        const payload = actionId.slice(sepIdx + 1);
        switch (prefix) {
            case 'ca': return this.chatHandler.handleConfirmCallback(payload, userState);
            case 'ra': return this.chatHandler.handleRejectCallback(payload, userState);
            case 'account': return this.commandHandler.handleAccountCallback(payload, userState);
            case 'cat_e': return this.categoryHandler.handleTypeCallback('expense', payload, userState);
            case 'cat_i': return this.categoryHandler.handleTypeCallback('income', payload, userState);
            case 'cat_d': return this.categoryHandler.handleDeleteCallback(payload, userState);
            case 'receipt_add': return this.photoHandler.handleReceiptAddCallback(payload, userState);
            case 'receipt_merge': return this.photoHandler.handleReceiptAddCallback(payload, userState, 'merge');
            case 'receipt_keep': return this.photoHandler.handleReceiptAddCallback(payload, userState, 'keep');
            case 'receipt_items': return this.photoHandler.handleItemsCallback(payload, userState);
            case 'receipt_date': return this.photoHandler.handleDateCallback(payload, userState);
            case 'receipt_rescan': return this.photoHandler.handleRescanCallback(payload, userState);
            case 'receipt_rescan_x': return this.photoHandler.handleRescanCancelCallback(payload, userState);
            case 'receipt_cancel': return this.photoHandler.handleReceiptCancelCallback(payload, userState);
            case 'receipt_part': {
                const [receiptId, tmpId] = payload.split(':');
                if (!receiptId || !tmpId)
                    return;
                return this.photoHandler.handlePartCallback(receiptId, tmpId, userState);
            }
            case 'receipt_new': return this.photoHandler.handleNewReceiptCallback(payload, userState);
            case 'fuel_log': return this.photoHandler.handleFuelLogCallback(payload, userState);
            case 'fuel_skip': return this.photoHandler.handleFuelSkipCallback(payload, userState);
            case 'catz_y': return this.categorizeHandler.handleYes(Number(payload), userState);
            case 'catz_n': return this.categorizeHandler.handleNo(Number(payload), userState);
            case 'catz_s': return this.categorizeHandler.handleStop(Number(payload), userState);
            case 'gp': return this.groupHandler.handlePick(payload, userState);
            case 'gc': return this.groupHandler.handleConfirm(payload, userState);
            case 'gx': return this.groupHandler.handleCancel(payload, userState);
            default: this.logger.warn(`Unknown callback prefix: ${prefix}`);
        }
    }
};
exports.SlackBotService = SlackBotService;
exports.SlackBotService = SlackBotService = SlackBotService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(10, (0, common_1.Inject)(types_1.SLACK_REDIS)),
    __metadata("design:paramtypes", [slack_link_service_1.SlackLinkService,
        slack_client_service_1.SlackClientService,
        command_handler_1.CommandHandler,
        chat_handler_1.ChatHandler,
        expense_handler_1.ExpenseHandler,
        income_handler_1.IncomeHandler,
        category_handler_1.CategoryHandler,
        voice_handler_1.VoiceHandler,
        photo_handler_1.PhotoHandler,
        categorize_handler_1.CategorizeHandler,
        ioredis_1.default,
        group_handler_1.GroupHandler,
        stats_handler_1.StatsHandler])
], SlackBotService);
//# sourceMappingURL=slack-bot.service.js.map