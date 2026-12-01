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
var SupportTelegramService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportTelegramService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const support_admin_service_1 = require("./support-admin.service");
const TG_LIMIT = 4096;
const DEFAULT_ADMIN_URL = 'https://admin.ai-budget.pl';
const MSG_NEED_REPLY = 'Ответьте реплаем на карточку пользователя — так я пойму, кому отправить.';
const MSG_MUTED = 'Пользователь заглушён — ответ не отправлен.';
const MSG_CARD_GONE = 'Карточка не найдена — возможно, пользователь удалил аккаунт. Ответ не отправлен.';
const MSG_TOO_LONG = 'Ответ длиннее 4000 символов — сократите, пожалуйста.';
const REPLY_MAX = 4000;
const MSG_INACTIVE = 'Пользователь удалил аккаунт — ответ не отправлен.';
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cutEscaped = (escaped, max) => {
    if (escaped.length <= max)
        return escaped;
    const cut = escaped.slice(0, Math.max(0, max - 1));
    return cut.replace(/&[a-z#0-9]{0,5}$/i, '') + '…';
};
let SupportTelegramService = SupportTelegramService_1 = class SupportTelegramService {
    constructor(config, prisma, admin) {
        this.prisma = prisma;
        this.admin = admin;
        this.logger = new common_1.Logger(SupportTelegramService_1.name);
        this.token = config.get('SUPPORT_TELEGRAM_BOT_TOKEN') || undefined;
        this.chatId = config.get('SUPPORT_TELEGRAM_CHAT_ID') || undefined;
        this.webhookUrl = config.get('SUPPORT_TELEGRAM_WEBHOOK_URL') || undefined;
        this.secret = config.get('SUPPORT_TELEGRAM_WEBHOOK_SECRET') || (0, crypto_1.randomBytes)(32).toString('hex');
        this.adminUrl = (config.get('SUPPORT_ADMIN_URL') || DEFAULT_ADMIN_URL).replace(/\/+$/, '');
    }
    async onModuleInit() {
        if (!this.token || !this.webhookUrl) {
            this.logger.log('Support Telegram bot not configured - webhook not registered');
            return;
        }
        try {
            await this.call('setWebhook', {
                url: `${this.webhookUrl.replace(/\/+$/, '')}/support-telegram/webhook`,
                secret_token: this.secret,
                allowed_updates: ['message'],
            });
        }
        catch (err) {
            this.logger.warn(`Support Telegram setWebhook failed: ${err.message}`);
        }
    }
    verifySecret(token) {
        if (!token)
            return false;
        const a = Buffer.from(token);
        const b = Buffer.from(this.secret);
        return a.length === b.length && (0, crypto_1.timingSafeEqual)(a, b);
    }
    async forwardUserMessage(message, thread, user) {
        if (!this.token || !this.chatId) {
            this.logger.warn('Support Telegram skipped (not configured)');
            return;
        }
        const text = this.buildCard(message, thread.id, user.name, user.id);
        const result = await this.call('sendMessage', {
            chat_id: this.chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
        });
        if (result?.message_id !== undefined) {
            await this.prisma.supportMessage.update({
                where: { id: message.id },
                data: { telegramMessageId: BigInt(result.message_id) },
            });
        }
    }
    async handleUpdate(update) {
        const msg = update?.message;
        if (!msg || !this.chatId || String(msg.chat?.id) !== String(this.chatId))
            return;
        const replyTo = msg.reply_to_message?.message_id;
        if (typeof msg.text !== 'string' || !msg.text.trim() || replyTo === undefined) {
            await this.say(MSG_NEED_REPLY, msg.message_id);
            return;
        }
        if (msg.text.length > REPLY_MAX) {
            await this.say(MSG_TOO_LONG, msg.message_id);
            return;
        }
        const card = await this.prisma.supportMessage.findUnique({
            where: { telegramMessageId: BigInt(replyTo) },
            select: { threadId: true, thread: { select: { muted: true, user: { select: { name: true } } } } },
        });
        if (!card) {
            await this.say(MSG_CARD_GONE, msg.message_id);
            return;
        }
        if (card.thread.muted) {
            await this.say(MSG_MUTED, msg.message_id);
            return;
        }
        const name = card.thread.user.name;
        try {
            const sent = await this.admin.reply(card.threadId, msg.text, 'telegram');
            const text = sent.translatedBody && sent.translatedLang
                ? `✓ Отправлено ${name} · ${sent.translatedLang}: ${sent.translatedBody}`
                : `✓ Отправлено ${name} (без перевода)`;
            await this.say(text, msg.message_id);
        }
        catch (err) {
            if (err.message === 'user_inactive') {
                await this.say(MSG_INACTIVE, msg.message_id);
                return;
            }
            throw err;
        }
    }
    buildCard(m, threadId, name, userId) {
        const lang = escapeHtml(m.bodyLang);
        const ctx = (m.context ?? {});
        const os = [ctx.platform, ctx.osVersion].filter(Boolean).join(' ');
        const ctxLine = [ctx.appVersion, os, ctx.locale, ctx.tier, ctx.fromRoute].filter(Boolean).join(' · ');
        const header = `🆕 <b>${escapeHtml(name)}</b> (${escapeHtml(userId)}) · ${lang}`;
        const footer = (ctxLine ? `<i>${escapeHtml(ctxLine)}</i>\n` : '') + `${escapeHtml(`${this.adminUrl}/support?thread=${threadId}`)}`;
        const hasTr = !!m.translatedBody;
        const originalLabel = `— original (${lang}):`;
        const overhead = header.length + footer.length + (hasTr ? originalLabel.length : 0) + 16;
        const budget = Math.max(0, TG_LIMIT - overhead);
        const first = escapeHtml(hasTr ? m.translatedBody : m.body);
        const second = hasTr ? escapeHtml(m.body) : '';
        let firstMax = budget;
        let secondMax = 0;
        if (hasTr) {
            const half = Math.floor(budget / 2);
            firstMax = Math.max(half, budget - second.length);
            secondMax = budget - Math.min(first.length, firstMax);
        }
        const parts = [header, cutEscaped(first, firstMax)];
        if (hasTr)
            parts.push(`${originalLabel}\n${cutEscaped(second, secondMax)}`);
        parts.push(footer);
        return parts.join('\n\n');
    }
    async say(text, replyToMessageId) {
        if (!this.chatId)
            return;
        await this.call('sendMessage', {
            chat_id: this.chatId,
            text: cutEscaped(escapeHtml(text), TG_LIMIT),
            parse_mode: 'HTML',
            reply_to_message_id: replyToMessageId,
        });
    }
    async call(method, payload) {
        const res = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => null));
        if (!res.ok || !json?.ok)
            throw new Error(`Telegram ${method} failed: ${json?.description ?? res.status}`);
        return json.result;
    }
};
exports.SupportTelegramService = SupportTelegramService;
exports.SupportTelegramService = SupportTelegramService = SupportTelegramService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        support_admin_service_1.SupportAdminService])
], SupportTelegramService);
//# sourceMappingURL=support-telegram.service.js.map