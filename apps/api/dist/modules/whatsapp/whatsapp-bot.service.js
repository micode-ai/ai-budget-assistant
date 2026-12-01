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
var WhatsAppBotService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppBotService = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = require("ioredis");
const whatsapp_link_service_1 = require("./whatsapp-link.service");
const whatsapp_client_service_1 = require("./whatsapp-client.service");
const command_handler_1 = require("./handlers/command.handler");
const chat_handler_1 = require("./handlers/chat.handler");
const expense_handler_1 = require("./handlers/expense.handler");
const income_handler_1 = require("./handlers/income.handler");
const category_handler_1 = require("./handlers/category.handler");
const voice_handler_1 = require("./handlers/voice.handler");
const photo_handler_1 = require("./handlers/photo.handler");
const purchase_request_handler_1 = require("./handlers/purchase-request.handler");
const categorize_handler_1 = require("./handlers/categorize.handler");
const group_handler_1 = require("./handlers/group.handler");
const stats_handler_1 = require("./handlers/stats.handler");
const whatsapp_digest_sender_1 = require("./digest/whatsapp-digest.sender");
const voice_digest_service_1 = require("../voice-digest/voice-digest.service");
const parse_command_1 = require("./helpers/parse-command");
const i18n_1 = require("./helpers/i18n");
const types_1 = require("./types");
const PHONE_RE = /^\d{7,15}$/;
const GRAPH_CODE_RECIPIENT_BLOCKED = 131026;
const GRAPH_CODE_OUTSIDE_WINDOW = 131047;
let WhatsAppBotService = WhatsAppBotService_1 = class WhatsAppBotService {
    constructor(linkService, client, commandHandler, chatHandler, expenseHandler, incomeHandler, categoryHandler, voiceHandler, photoHandler, purchaseRequestHandler, categorizeHandler, digestSender, redis, voiceDigestService, groupHandler, statsHandler) {
        this.linkService = linkService;
        this.client = client;
        this.commandHandler = commandHandler;
        this.chatHandler = chatHandler;
        this.expenseHandler = expenseHandler;
        this.incomeHandler = incomeHandler;
        this.categoryHandler = categoryHandler;
        this.voiceHandler = voiceHandler;
        this.photoHandler = photoHandler;
        this.purchaseRequestHandler = purchaseRequestHandler;
        this.categorizeHandler = categorizeHandler;
        this.digestSender = digestSender;
        this.redis = redis;
        this.voiceDigestService = voiceDigestService;
        this.groupHandler = groupHandler;
        this.statsHandler = statsHandler;
        this.logger = new common_1.Logger(WhatsAppBotService_1.name);
    }
    async handleUpdate(body) {
        const value = body?.entry?.[0]?.changes?.[0]?.value;
        if (!value)
            return;
        for (const status of value.statuses ?? []) {
            await this.handleStatus(status);
        }
        const messages = value.messages ?? [];
        if (messages.length === 0)
            return;
        const contacts = value.contacts ?? [];
        for (const msg of messages) {
            if (typeof msg.from !== 'string' || !PHONE_RE.test(msg.from)) {
                this.logger.debug(`Skipping message from non-phone: ${msg.from}`);
                continue;
            }
            if (msg.type === 'audio' ||
                msg.type === 'voice' ||
                msg.type === 'image' ||
                msg.type === 'document') {
                if (msg.context?.referred_product) {
                    continue;
                }
            }
            const profileName = contacts.find((c) => c.wa_id === msg.from)?.profile?.name;
            await this.processMessage(msg, profileName);
        }
    }
    async handleStatus(status) {
        if (status?.status !== 'failed' || typeof status.id !== 'string')
            return;
        const codes = (status.errors ?? []).map((e) => e?.code);
        try {
            if (codes.includes(GRAPH_CODE_RECIPIENT_BLOCKED)) {
                const userId = await this.digestSender.takeDigestRecipient(status.id);
                if (userId)
                    await this.voiceDigestService.handleBlocked(userId, 'whatsapp');
                return;
            }
            if (codes.includes(GRAPH_CODE_OUTSIDE_WINDOW)) {
                this.logger.warn(`WhatsApp message ${status.id} failed async with 131047 (outside the 24h window)`);
            }
        }
        catch (err) {
            this.logger.warn(`WhatsApp status handling failed for ${status.id}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async processMessage(msg, profileName) {
        const setOk = await this.redis.set(`wa:msg:${msg.id}`, '1', 'EX', 86400, 'NX');
        if (setOk !== 'OK') {
            this.logger.debug(`Duplicate inbound dropped: ${msg.id}`);
            return;
        }
        const waPhone = `+${msg.from}`;
        const link = await this.linkService.getLink(waPhone);
        const userState = link
            ? {
                userId: link.userId,
                accountId: link.defaultAccountId,
                accountRole: link.accountRole,
                accountName: link.account?.name ?? '',
                multiAccount: link.multiAccount,
                conversationId: link.conversationId,
                currencyCode: link.user.currencyCode,
                language: link.user.language || 'en',
                waPhoneNumber: waPhone,
            }
            : undefined;
        if (link) {
            void this.linkService.updateLastInbound(waPhone);
        }
        try {
            await this.dispatch(msg, waPhone, userState, profileName);
        }
        catch (err) {
            this.logger.error(`Handler crash on msg ${msg.id}: ${err instanceof Error ? err.stack || err.message : err}`);
            try {
                await this.client.sendText(waPhone, (0, i18n_1.t)('somethingWrong', userState?.language));
            }
            catch {
            }
        }
    }
    async dispatch(msg, waPhone, userState, profileName) {
        if (msg.type === 'interactive') {
            if (!userState) {
                await this.client.sendText(waPhone, (0, i18n_1.t)('linkFirst'));
                return;
            }
            const id = msg.interactive.type === 'button_reply'
                ? msg.interactive.button_reply.id
                : msg.interactive.list_reply.id;
            await this.routeCallback(id, userState);
            return;
        }
        if (msg.type === 'button') {
            if (!userState) {
                await this.client.sendText(waPhone, (0, i18n_1.t)('linkFirst'));
                return;
            }
            await this.routeCallback(msg.button.payload, userState);
            return;
        }
        if (msg.type === 'voice' || msg.type === 'audio') {
            if (!userState) {
                await this.client.sendText(waPhone, (0, i18n_1.t)('linkFirst'));
                return;
            }
            await this.voiceHandler.handle(msg, userState);
            return;
        }
        if (msg.type === 'image') {
            if (!userState) {
                await this.client.sendText(waPhone, (0, i18n_1.t)('linkFirst'));
                return;
            }
            await this.photoHandler.handleImage(msg, userState);
            return;
        }
        if (msg.type === 'document') {
            if (!userState) {
                await this.client.sendText(waPhone, (0, i18n_1.t)('linkFirst'));
                return;
            }
            await this.photoHandler.handleDocument(msg, userState);
            return;
        }
        if (msg.type === 'text') {
            const text = msg.text.body;
            const parsed = (0, parse_command_1.parseCommand)(text);
            if (parsed?.command === 'link') {
                await this.commandHandler.handleLink(waPhone, parsed.args, profileName);
                return;
            }
            if (!userState) {
                await this.client.sendText(waPhone, (0, i18n_1.t)('welcomeNew', undefined));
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
                    case 'expense':
                        return this.expenseHandler.handle(parsed.args, userState);
                    case 'income':
                        return this.incomeHandler.handle(parsed.args, userState);
                    case 'help':
                        return this.commandHandler.handleHelp(userState);
                    case 'unlink':
                        return this.commandHandler.handleUnlink(userState);
                    case 'account':
                    case 'menu':
                        return this.commandHandler.handleAccount(userState);
                    case 'newchat':
                        return this.commandHandler.handleNewChat(userState);
                    case 'usage':
                        return this.commandHandler.handleUsage(userState);
                    case 'category':
                        return this.categoryHandler.handle(parsed.args, userState);
                    case 'categories':
                        return this.categoryHandler.handleList(userState);
                    case 'categorize':
                        return this.categorizeHandler.handle(userState);
                    case 'digest':
                        return this.commandHandler.handleDigest(parsed.args, userState);
                    case 'stats':
                        return this.statsHandler.handle(userState);
                    case 'group':
                        return this.groupHandler.handle(parsed.args, msg.id, userState);
                }
            }
            await this.chatHandler.handleText(text, userState);
        }
    }
    async routeCallback(id, userState) {
        const sepIdx = id.indexOf('--');
        if (sepIdx < 0) {
            this.logger.warn(`Callback id missing '--' separator: ${id}`);
            return;
        }
        const prefix = id.slice(0, sepIdx);
        const payload = id.slice(sepIdx + 2);
        switch (prefix) {
            case 'ca':
                return this.chatHandler.handleConfirmCallback(payload, userState);
            case 'ra':
                return this.chatHandler.handleRejectCallback(payload, userState);
            case 'account':
                return this.commandHandler.handleAccountCallback(payload, userState);
            case 'cat_e':
                return this.categoryHandler.handleTypeCallback('expense', payload, userState);
            case 'cat_i':
                return this.categoryHandler.handleTypeCallback('income', payload, userState);
            case 'cat_d':
                return this.categoryHandler.handleDeleteCallback(payload, userState);
            case 'receipt_add':
                return this.photoHandler.handleReceiptAddCallback(payload, userState);
            case 'receipt_merge':
                return this.photoHandler.handleReceiptAddCallback(payload, userState, 'merge');
            case 'receipt_keep':
                return this.photoHandler.handleReceiptAddCallback(payload, userState, 'keep');
            case 'receipt_edit':
                return this.photoHandler.handleEditMenuCallback(payload, userState);
            case 'receipt_items':
                return this.photoHandler.handleItemsCallback(payload, userState);
            case 'receipt_date':
                return this.photoHandler.handleDateCallback(payload, userState);
            case 'receipt_rescan':
                return this.photoHandler.handleRescanCallback(payload, userState);
            case 'receipt_rescan_x':
                return this.photoHandler.handleRescanCancelCallback(payload, userState);
            case 'receipt_cancel':
                return this.photoHandler.handleReceiptCancelCallback(payload, userState);
            case 'receipt_part': {
                const [receiptId, tmpId] = payload.split('--');
                if (!receiptId || !tmpId)
                    return;
                return this.photoHandler.handlePartCallback(receiptId, tmpId, userState);
            }
            case 'receipt_new':
                return this.photoHandler.handleNewReceiptCallback(payload, userState);
            case 'fuel_log':
                return this.photoHandler.handleFuelLogCallback(payload, userState);
            case 'fuel_skip':
                return this.photoHandler.handleFuelSkipCallback(payload, userState);
            case 'pr_approve':
            case 'pr_reject':
                return this.purchaseRequestHandler.handleCallback(prefix, payload, userState);
            case 'catz_y':
                return this.categorizeHandler.handleYes(Number(payload), userState);
            case 'catz_n':
                return this.categorizeHandler.handleNo(Number(payload), userState);
            case 'catz_s':
                return this.categorizeHandler.handleStop(Number(payload), userState);
            case 'gp':
                return this.groupHandler.handlePick(payload, userState);
            case 'gc':
                return this.groupHandler.handleConfirm(payload, userState);
            case 'gx':
                return this.groupHandler.handleCancel(payload, userState);
            case 'st':
                return this.statsHandler.handleCallback(payload, userState);
            case 'sg':
                return this.statsHandler.handleGroupCallback(payload, userState);
            case 'vd':
                return this.handleDigestCallback(payload, userState);
            default:
                this.logger.warn(`Unknown callback prefix: ${prefix}`);
        }
    }
    async handleDigestCallback(payload, userState) {
        if (payload !== 'listen') {
            this.logger.warn(`Unknown vd callback payload: ${payload}`);
            return;
        }
        const delivered = await this.digestSender.deliverPending(userState.userId);
        if (!delivered) {
            await this.client.sendText(userState.waPhoneNumber, (0, i18n_1.t)('digestExpired', userState.language));
        }
    }
};
exports.WhatsAppBotService = WhatsAppBotService;
exports.WhatsAppBotService = WhatsAppBotService = WhatsAppBotService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(12, (0, common_1.Inject)(types_1.WA_REDIS)),
    __metadata("design:paramtypes", [whatsapp_link_service_1.WhatsAppLinkService,
        whatsapp_client_service_1.WhatsAppClientService,
        command_handler_1.CommandHandler,
        chat_handler_1.ChatHandler,
        expense_handler_1.ExpenseHandler,
        income_handler_1.IncomeHandler,
        category_handler_1.CategoryHandler,
        voice_handler_1.VoiceHandler,
        photo_handler_1.PhotoHandler,
        purchase_request_handler_1.PurchaseRequestHandler,
        categorize_handler_1.CategorizeHandler,
        whatsapp_digest_sender_1.WhatsAppDigestSender,
        ioredis_1.default,
        voice_digest_service_1.VoiceDigestService,
        group_handler_1.GroupHandler,
        stats_handler_1.StatsHandler])
], WhatsAppBotService);
//# sourceMappingURL=whatsapp-bot.service.js.map