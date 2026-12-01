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
var StatsHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatsHandler = void 0;
const common_1 = require("@nestjs/common");
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const telegram_keyboard_1 = require("../charts/telegram-keyboard");
const i18n_1 = require("../helpers/i18n");
const format_telegram_1 = require("../helpers/format-telegram");
const HTML = { parse_mode: 'HTML' };
let StatsHandler = StatsHandler_1 = class StatsHandler {
    constructor(delivery) {
        this.delivery = delivery;
        this.logger = new common_1.Logger(StatsHandler_1.name);
    }
    async handle(ctx) {
        if (!ctx.userState) {
            await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), HTML);
            return;
        }
        await this.render(ctx, { type: 'spending_period', period: 'this_month' }, false);
    }
    async handleCallback(ctx, payload) {
        await ctx.answerCbQuery().catch(() => undefined);
        if (!ctx.userState) {
            await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), HTML);
            return;
        }
        const [ti, pi] = payload.split(':').map((x) => Number(x));
        const type = chart_sender_registry_1.PICKER_TYPES[ti]?.type;
        const period = chart_sender_registry_1.PICKER_PERIODS[pi]?.period;
        if (!type || !period)
            return;
        await this.render(ctx, { type, period }, true);
    }
    async handleGroupCallback(ctx, payload) {
        await ctx.answerCbQuery().catch(() => undefined);
        if (!ctx.userState) {
            await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), HTML);
            return;
        }
        const [gi, ti, pi] = payload.split(':').map((x) => Number(x));
        const type = chart_sender_registry_1.PICKER_TYPES[ti]?.type;
        const period = chart_sender_registry_1.PICKER_PERIODS[pi]?.period;
        if (!chart_sender_registry_1.PICKER_GROUPS[gi] || !type || !period)
            return;
        const req = { type, period };
        const { userId, language } = ctx.userState;
        try {
            const buttons = await this.delivery.pickerFor(userId, req, language, gi);
            await ctx.editMessageReplyMarkup((0, telegram_keyboard_1.toTelegramKeyboard)(buttons));
            return;
        }
        catch (err) {
            if (/message is not modified/i.test(err instanceof Error ? err.message : String(err)))
                return;
            this.logger.warn(`editMessageReplyMarkup failed, sending a new picker message: ${err instanceof Error ? err.message : err}`);
        }
        await this.render(ctx, req, false, gi);
    }
    async render(ctx, req, edit, groupIdx) {
        const { userId, accountId, language } = ctx.userState;
        try {
            const prepared = await this.delivery.prepare(userId, accountId, req, language, groupIdx);
            if (!prepared.ok) {
                await ctx.reply(prepared.text, HTML);
                return;
            }
            const reply_markup = (0, telegram_keyboard_1.toTelegramKeyboard)(prepared.buttons);
            if (edit) {
                try {
                    await ctx.editMessageMedia({
                        type: 'photo',
                        media: { source: prepared.png },
                        caption: (0, format_telegram_1.escapeHtml)(prepared.caption),
                        parse_mode: 'HTML',
                    }, { reply_markup });
                    return;
                }
                catch (err) {
                    this.logger.warn(`editMessageMedia failed, sending a new photo: ${err instanceof Error ? err.message : err}`);
                }
            }
            await ctx.replyWithPhoto({ source: prepared.png }, { caption: (0, format_telegram_1.escapeHtml)(prepared.caption), parse_mode: 'HTML', reply_markup });
        }
        catch (err) {
            this.logger.warn(`/stats failed: ${err instanceof Error ? err.message : err}`);
            await ctx.reply((0, i18n_1.t)('chartRenderFailed', language), HTML);
        }
    }
};
exports.StatsHandler = StatsHandler;
exports.StatsHandler = StatsHandler = StatsHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chart_delivery_service_1.ChartDeliveryService])
], StatsHandler);
//# sourceMappingURL=stats.handler.js.map