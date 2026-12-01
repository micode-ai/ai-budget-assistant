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
var GroupHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupHandler = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const group_bot_service_1 = require("../../groups/group-bot.service");
const i18n_1 = require("../helpers/i18n");
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const PLATFORM = { keyPrefix: 'telegram:grp', t: i18n_1.t, escape: escapeHtml, command: '/group' };
let GroupHandler = GroupHandler_1 = class GroupHandler {
    constructor(groupBot) {
        this.groupBot = groupBot;
        this.logger = new common_1.Logger(GroupHandler_1.name);
    }
    async handle(ctx) {
        const lang = ctx.userState?.language ?? ctx.from?.language_code;
        try {
            if (ctx.chat?.type !== 'private') {
                await ctx.reply((0, i18n_1.t)('groupPrivateOnly', lang));
                return;
            }
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', lang), { parse_mode: 'HTML' });
                return;
            }
            const message = ctx.message && 'text' in ctx.message ? ctx.message : null;
            const args = (message?.text ?? '').replace(/^\/group(@\w+)?\s*/i, '');
            const messageKey = `${ctx.chat?.id ?? ctx.from?.id}:${message?.message_id ?? Date.now()}`;
            const reply = await this.groupBot.start(PLATFORM, this.caller(ctx), args, messageKey);
            await this.send(ctx, reply, false);
        }
        catch (error) {
            this.logger.error(`Error in /group: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', lang));
        }
    }
    async handlePick(ctx, payload) {
        const [draftId, index] = payload.split(':');
        await this.callback(ctx, () => this.groupBot.pick(PLATFORM, this.caller(ctx), draftId ?? '', index ?? ''));
    }
    async handleConfirm(ctx, draftId) {
        await this.callback(ctx, () => this.groupBot.confirm(PLATFORM, this.caller(ctx), draftId));
    }
    async handleCancel(ctx, draftId) {
        await this.callback(ctx, () => this.groupBot.cancel(PLATFORM, this.caller(ctx), draftId));
    }
    caller(ctx) {
        return { userId: ctx.userState.userId, language: ctx.userState.language };
    }
    async callback(ctx, run) {
        try {
            if (ctx.chat?.type !== 'private') {
                await ctx.answerCbQuery((0, i18n_1.t)('groupPrivateOnly', ctx.userState?.language ?? ctx.from?.language_code));
                return;
            }
            if (!ctx.userState) {
                await ctx.answerCbQuery((0, i18n_1.t)('linkFirst', ctx.from?.language_code));
                return;
            }
            await ctx.answerCbQuery();
            await this.send(ctx, await run(), true);
        }
        catch (error) {
            this.logger.error(`Error in a /group callback: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async send(ctx, reply, edit) {
        let extra = { parse_mode: 'HTML' };
        if (reply.kind === 'picker') {
            extra = {
                ...extra,
                ...telegraf_1.Markup.inlineKeyboard(reply.options.map((o) => [telegraf_1.Markup.button.callback(o.label.slice(0, 60), `gp:${reply.draftId}:${o.index}`)])),
            };
        }
        else if (reply.kind === 'confirm') {
            extra = {
                ...extra,
                ...telegraf_1.Markup.inlineKeyboard([
                    telegraf_1.Markup.button.callback(reply.confirmLabel, `gc:${reply.draftId}`),
                    telegraf_1.Markup.button.callback(reply.cancelLabel, `gx:${reply.draftId}`),
                ]),
            };
        }
        if (edit) {
            await ctx.editMessageText(reply.text, extra);
            return;
        }
        await ctx.reply(reply.text, extra);
    }
};
exports.GroupHandler = GroupHandler;
exports.GroupHandler = GroupHandler = GroupHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [group_bot_service_1.GroupBotService])
], GroupHandler);
//# sourceMappingURL=group.handler.js.map