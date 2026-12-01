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
const slack_client_service_1 = require("../slack-client.service");
const slack_link_service_1 = require("../slack-link.service");
const chat_action_recorder_service_1 = require("../../ai/services/chat-action-recorder.service");
const parse_amount_1 = require("../../whatsapp/helpers/parse-amount");
const bot_account_1 = require("../../../common/utils/bot-account");
const i18n_1 = require("../helpers/i18n");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
let ExpenseHandler = ExpenseHandler_1 = class ExpenseHandler {
    constructor(expensesService, slackClient, chatActionRecorder, linkService) {
        this.expensesService = expensesService;
        this.slackClient = slackClient;
        this.chatActionRecorder = chatActionRecorder;
        this.linkService = linkService;
        this.logger = new common_1.Logger(ExpenseHandler_1.name);
    }
    async handle(args, userState) {
        try {
            const lang = userState.language;
            const teamId = userState.slackTeamId;
            if (userState.accountRole === 'viewer') {
                await this.slackClient.sendText(teamId, userState.channel, (0, i18n_1.t)('viewerRestricted', lang));
                return;
            }
            if (!args || !args.trim()) {
                await this.slackClient.sendText(teamId, userState.channel, 'Usage: *expense <amount> [description]*\n\nExamples:\n  expense 50 lunch\n  expense 100 UAH taxi\n  expense €25 coffee');
                return;
            }
            const parsed = (0, parse_amount_1.parseAmount)(args);
            if (!parsed) {
                await this.slackClient.sendText(teamId, userState.channel, '❌ Could not parse the amount. Please use: expense 50 description');
                return;
            }
            const currencyCode = parsed.currencyCode || userState.currencyCode;
            const now = new Date();
            const { expense } = await this.expensesService.create(userState.accountId, userState.userId, {
                localId: (0, crypto_1.randomUUID)(),
                amount: parsed.amount,
                currencyCode,
                description: parsed.description || '',
                date: now.toISOString(),
                source: 'slack',
            });
            const categoryName = expense?.category?.name ? ` (${expense.category.name})` : '';
            const amountStr = `${parsed.amount.toFixed(2)} ${currencyCode}`;
            const descPart = parsed.description ? ` — ${parsed.description}` : '';
            await this.slackClient.sendText(teamId, userState.channel, `${(0, i18n_1.t)('expenseCreated', lang)}: *${amountStr}*${descPart}${categoryName}${(0, bot_account_1.accountFooter)(i18n_1.t, lang, { name: userState.accountName ?? '', multiAccount: !!userState.multiAccount })}`);
            if (expense) {
                const currentConversationId = userState.conversationId;
                void this.chatActionRecorder
                    .recordExternalWrite({
                    userId: userState.userId,
                    accountId: userState.accountId,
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
                        return this.linkService.updateConversationId(userState.slackUserId, newConversationId);
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseHandler.recordUndoable'));
            }
        }
        catch (error) {
            this.logger.error(`Error creating expense: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
};
exports.ExpenseHandler = ExpenseHandler;
exports.ExpenseHandler = ExpenseHandler = ExpenseHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [expenses_service_1.ExpensesService,
        slack_client_service_1.SlackClientService,
        chat_action_recorder_service_1.ChatActionRecorderService,
        slack_link_service_1.SlackLinkService])
], ExpenseHandler);
//# sourceMappingURL=expense.handler.js.map