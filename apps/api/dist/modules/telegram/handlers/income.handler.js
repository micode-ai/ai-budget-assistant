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
var IncomeHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IncomeHandler = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const incomes_service_1 = require("../../incomes/incomes.service");
const chat_action_recorder_service_1 = require("../../ai/services/chat-action-recorder.service");
const telegram_link_service_1 = require("../telegram-link.service");
const parse_amount_1 = require("../helpers/parse-amount");
const format_telegram_1 = require("../helpers/format-telegram");
const bot_account_1 = require("../../../common/utils/bot-account");
const format_telegram_2 = require("../helpers/format-telegram");
const i18n_1 = require("../helpers/i18n");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
let IncomeHandler = IncomeHandler_1 = class IncomeHandler {
    constructor(incomesService, chatActionRecorder, linkService) {
        this.incomesService = incomesService;
        this.chatActionRecorder = chatActionRecorder;
        this.linkService = linkService;
        this.logger = new common_1.Logger(IncomeHandler_1.name);
    }
    async handle(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply('Please link your account first. Use /link <code>.');
                return;
            }
            if (ctx.userState.accountRole === 'viewer') {
                await ctx.reply((0, i18n_1.t)('viewerRestricted', ctx.userState.language));
                return;
            }
            const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text : '';
            const args = text.replace(/^\/income\s*/i, '').trim();
            if (!args) {
                await ctx.reply('Usage: <code>/income &lt;amount&gt; [description]</code>\n\n' +
                    'Examples:\n' +
                    '  <code>/income 3000 salary</code>\n' +
                    '  <code>/income 500 UAH freelance</code>', { parse_mode: 'HTML' });
                return;
            }
            const parsed = (0, parse_amount_1.parseAmount)(args);
            if (!parsed) {
                await ctx.reply('❌ Could not parse the amount. Please use: <code>/income 3000 description</code>', { parse_mode: 'HTML' });
                return;
            }
            const currencyCode = parsed.currencyCode || ctx.userState.currencyCode;
            const now = new Date();
            const income = await this.incomesService.create(ctx.userState.accountId, ctx.userState.userId, {
                localId: (0, crypto_1.randomUUID)(),
                amount: parsed.amount,
                currencyCode,
                description: parsed.description || '',
                date: now.toISOString(),
            });
            const categoryName = income?.category?.name ? ` (${income.category.name})` : '';
            await ctx.reply(`✅ Income added: <b>${(0, format_telegram_1.formatCurrency)(parsed.amount, currencyCode)}</b>${parsed.description ? ` — ${parsed.description}` : ''}${categoryName}${(0, bot_account_1.accountFooter)(i18n_1.t, ctx.userState.language, { name: ctx.userState.accountName ?? '', multiAccount: !!ctx.userState.multiAccount }, format_telegram_2.escapeHtml)}`, { parse_mode: 'HTML' });
            if (income) {
                const currentConversationId = ctx.userState.conversationId;
                const telegramUserId = ctx.userState.telegramUserId;
                void this.chatActionRecorder
                    .recordExternalWrite({
                    userId: ctx.userState.userId,
                    accountId: ctx.userState.accountId,
                    conversationId: currentConversationId,
                    actionType: 'create_income',
                    resultData: {
                        id: income.id,
                        amount: Number(income.amount),
                        currencyCode: income.currencyCode,
                        description: income.description,
                        category: income?.category?.name,
                        date: income.date,
                    },
                })
                    .then((newConversationId) => {
                    if (newConversationId !== currentConversationId) {
                        return this.linkService.updateConversationId(telegramUserId, newConversationId);
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'IncomeHandler.recordUndoable'));
            }
        }
        catch (error) {
            this.logger.error(`Error creating income: ${error}`);
            await ctx.reply('❌ Could not add income. Please try again.');
        }
    }
};
exports.IncomeHandler = IncomeHandler;
exports.IncomeHandler = IncomeHandler = IncomeHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [incomes_service_1.IncomesService,
        chat_action_recorder_service_1.ChatActionRecorderService,
        telegram_link_service_1.TelegramLinkService])
], IncomeHandler);
//# sourceMappingURL=income.handler.js.map