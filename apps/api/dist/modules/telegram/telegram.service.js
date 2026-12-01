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
var TelegramService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
let TelegramService = TelegramService_1 = class TelegramService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(TelegramService_1.name);
        this.botToken = this.config.get('OPS_TELEGRAM_BOT_TOKEN');
        this.chatId = this.config.get('OPS_TELEGRAM_CHAT_ID');
        const name = this.config.get('OPS_PROJECT_NAME')?.trim();
        this.projectPrefix = name ? `<b>[${name}]</b> ` : '';
        if (this.botToken && this.chatId) {
            this.logger.log('Ops Telegram notifications configured');
        }
        else {
            this.logger.warn('Ops Telegram bot not configured — ops notifications will not be sent');
        }
    }
    async sendMessage(text) {
        if (!this.botToken || !this.chatId) {
            this.logger.warn('Telegram message skipped (not configured)');
            return false;
        }
        try {
            const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: this.chatId,
                    text: `${this.projectPrefix}${text}`,
                    parse_mode: 'HTML',
                }),
            });
            if (!res.ok) {
                const body = await res.text();
                this.logger.error(`Telegram API error (${res.status}): ${body}`);
                return false;
            }
            this.logger.log('Telegram message sent');
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to send Telegram message: ${error}`);
            return false;
        }
    }
    async sendDocument(buffer, filename, caption) {
        if (!this.botToken || !this.chatId) {
            this.logger.warn('Telegram document skipped (not configured)');
            return false;
        }
        try {
            const form = new FormData();
            form.append('chat_id', this.chatId);
            const cap = `${this.projectPrefix}${caption || ''}`.trim();
            if (cap) {
                form.append('caption', cap.slice(0, 1024));
                form.append('parse_mode', 'HTML');
            }
            form.append('document', new Blob([new Uint8Array(buffer)]), filename || 'document');
            const url = `https://api.telegram.org/bot${this.botToken}/sendDocument`;
            const res = await fetch(url, { method: 'POST', body: form });
            if (!res.ok) {
                const body = await res.text();
                this.logger.error(`Telegram sendDocument error (${res.status}): ${body}`);
                return false;
            }
            this.logger.log('Telegram document sent');
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to send Telegram document: ${error}`);
            return false;
        }
    }
    notifyNewUser(name, email) {
        const text = `🆕 <b>New user registered</b>\n\nName: ${name}\nEmail: ${email}`;
        this.sendMessage(text).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TelegramService.notifyNewUser'));
    }
    notifyNewSubscription(userName, userEmail, tier) {
        const text = `💰 <b>New subscription</b>\n\nUser: ${userName}\nEmail: ${userEmail}\nPlan: ${tier.toUpperCase()}`;
        this.sendMessage(text).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TelegramService.notifyNewSubscription'));
    }
};
exports.TelegramService = TelegramService;
exports.TelegramService = TelegramService = TelegramService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], TelegramService);
//# sourceMappingURL=telegram.service.js.map