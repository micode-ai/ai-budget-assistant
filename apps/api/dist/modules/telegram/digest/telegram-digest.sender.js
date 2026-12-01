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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramDigestSender = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const digest_channel_registry_1 = require("../../voice-digest/digest-channel.registry");
const telegram_bot_service_1 = require("../telegram-bot.service");
const telegram_link_service_1 = require("../telegram-link.service");
const BLOCKED_ERROR_CODE = 403;
let TelegramDigestSender = class TelegramDigestSender {
    constructor(registry, botService, linkService) {
        this.registry = registry;
        this.botService = botService;
        this.linkService = linkService;
        this.channel = 'telegram';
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
            throw new digest_channel_registry_1.DigestUnavailableError('No active Telegram link for user');
        }
        try {
            await this.botService.sendDigest(link.telegramUserId, payload.audio, payload.text);
            return 'sent';
        }
        catch (err) {
            if (err instanceof digest_channel_registry_1.DigestUnavailableError) {
                throw err;
            }
            if (this.isBlocked(err)) {
                throw new digest_channel_registry_1.DigestBlockedError('Telegram recipient blocked the bot');
            }
            throw err;
        }
    }
    isBlocked(err) {
        if (err instanceof telegraf_1.TelegramError) {
            return err.response?.error_code === BLOCKED_ERROR_CODE;
        }
        const code = err?.response?.error_code;
        return code === BLOCKED_ERROR_CODE;
    }
};
exports.TelegramDigestSender = TelegramDigestSender;
exports.TelegramDigestSender = TelegramDigestSender = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [digest_channel_registry_1.DigestChannelRegistry,
        telegram_bot_service_1.TelegramBotService,
        telegram_link_service_1.TelegramLinkService])
], TelegramDigestSender);
//# sourceMappingURL=telegram-digest.sender.js.map