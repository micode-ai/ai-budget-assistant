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
var ExpenseHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpenseHandler = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const expenses_service_1 = require("../../expenses/expenses.service");
const chat_action_recorder_service_1 = require("../../ai/services/chat-action-recorder.service");
const telegram_link_service_1 = require("../telegram-link.service");
const parse_amount_1 = require("../helpers/parse-amount");
const format_telegram_1 = require("../helpers/format-telegram");
const bot_account_1 = require("../../../common/utils/bot-account");
const format_telegram_2 = require("../helpers/format-telegram");
const i18n_1 = require("../helpers/i18n");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
let ExpenseHandler = ExpenseHandler_1 = class ExpenseHandler {
    constructor(expensesService, chatActionRecorder, linkService) {
        this.expensesService = expensesService;
        this.chatActionRecorder = chatActionRecorder;
        this.linkService = linkService;
        this.logger = new common_1.Logger(ExpenseHandler_1.name);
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
            const args = text.replace(/^\/expense\s*/i, '').trim();
            if (!args) {
                await ctx.reply('Usage: <code>/expense &lt;amount&gt; [description]</code>\n\n' +
                    'Examples:\n' +
                    '  <code>/expense 50 lunch</code>\n' +
                    '  <code>/expense 100 UAH taxi</code>\n' +
                    '  <code>/expense €25 coffee</code>', { parse_mode: 'HTML' });
                return;
            }
            const parsed = (0, parse_amount_1.parseAmount)(args);
            if (!parsed) {
                await ctx.reply('❌ Could not parse the amount. Please use: <code>/expense 50 description</code>', { parse_mode: 'HTML' });
                return;
            }
            const currencyCode = parsed.currencyCode || ctx.userState.currencyCode;
            const now = new Date();
            const { expense } = await this.expensesService.create(ctx.userState.accountId, ctx.userState.userId, {
                localId: (0, crypto_1.randomUUID)(),
                amount: parsed.amount,
                currencyCode,
                description: parsed.description || '',
                date: now.toISOString(),
                source: 'telegram',
            });
            const categoryName = expense?.category?.name ? ` (${expense.category.name})` : '';
            await ctx.reply(`✅ Expense added: <b>${(0, format_telegram_1.formatCurrency)(parsed.amount, currencyCode)}</b>${parsed.description ? ` — ${parsed.description}` : ''}${categoryName}${(0, bot_account_1.accountFooter)(i18n_1.t, ctx.userState.language, { name: ctx.userState.accountName ?? '', multiAccount: !!ctx.userState.multiAccount }, format_telegram_2.escapeHtml)}`, { parse_mode: 'HTML' });
            if (expense) {
                const currentConversationId = ctx.userState.conversationId;
                const telegramUserId = ctx.userState.telegramUserId;
                void this.chatActionRecorder
                    .recordExternalWrite({
                    userId: ctx.userState.userId,
                    accountId: ctx.userState.accountId,
                    conversationId: currentConversationId,
                    actionType: 'create_expense',
                    resultData: {
                        id: expense.id,
                        amount: Number(expense.amount),
                        currencyCode: expense.currencyCode,
                        description: expense.description,
                        category: expense?.category?.name,
                        date: expense.date,
                    },
                })
                    .then((newConversationId) => {
                    if (newConversationId !== currentConversationId) {
                        return this.linkService.updateConversationId(telegramUserId, newConversationId);
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseHandler.recordUndoable'));
            }
        }
        catch (error) {
            this.logger.error(`Error creating expense: ${error}`);
            await ctx.reply('❌ Could not add expense. Please try again.');
        }
    }
};
exports.ExpenseHandler = ExpenseHandler;
exports.ExpenseHandler = ExpenseHandler = ExpenseHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [expenses_service_1.ExpensesService,
        chat_action_recorder_service_1.ChatActionRecorderService,
        telegram_link_service_1.TelegramLinkService])
], ExpenseHandler);
//# sourceMappingURL=expense.handler.js.map