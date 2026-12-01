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
var ChatActionLifecycleService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatActionLifecycleService = exports.PENDING_ACTION_TTL_SEC = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../../database/prisma.service");
const ai_tools_service_1 = require("./ai-tools.service");
const prompt_builder_service_1 = require("./prompt-builder.service");
const UNDOABLE_ACTION_TYPES = new Set([
    'create_expense',
    'create_income',
    'create_debt',
    'record_debt_repayment',
    'update_goal_balance',
]);
const UNDO_WINDOW_MS = 15 * 60 * 1000;
exports.PENDING_ACTION_TTL_SEC = 1800;
let ChatActionLifecycleService = ChatActionLifecycleService_1 = class ChatActionLifecycleService {
    constructor(prisma, promptBuilder, aiToolsService) {
        this.prisma = prisma;
        this.promptBuilder = promptBuilder;
        this.aiToolsService = aiToolsService;
        this.logger = new common_1.Logger(ChatActionLifecycleService_1.name);
    }
    async confirmAction(userId, conversationId, actionId, accountId) {
        const conversation = await this.prisma.chatConversation.findFirst({
            where: { id: conversationId, accountId, OR: [{ isShared: true }, { userId }] },
        });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        const pendingMessage = await this.prisma.chatMessage.findFirst({
            where: {
                conversationId,
                role: 'pending_action',
                senderUserId: userId,
            },
            orderBy: { createdAt: 'desc' },
        });
        if (!pendingMessage) {
            throw new common_1.NotFoundException('Pending action not found or expired');
        }
        if (Date.now() - new Date(pendingMessage.createdAt).getTime() > exports.PENDING_ACTION_TTL_SEC * 1000) {
            throw new common_1.NotFoundException('Pending action not found or expired');
        }
        const pendingData = JSON.parse(pendingMessage.content);
        if (pendingData.id !== actionId) {
            throw new common_1.NotFoundException('Pending action not found');
        }
        const effectiveAccountId = pendingData.accountId || accountId || '';
        const result = await this.aiToolsService.executeAction(pendingData.actionType, pendingData.data, effectiveAccountId, userId);
        await this.prisma.chatMessage.update({
            where: { id: pendingMessage.id },
            data: {
                role: 'action_executed',
                content: JSON.stringify({ ...pendingData, status: 'executed', result }),
            },
        });
        if (pendingData.actionType === 'undo_last_action' && result.success) {
            const sourceMessageId = String(pendingData.data?.sourceMessageId || '');
            if (sourceMessageId) {
                try {
                    const sourceMsg = await this.prisma.chatMessage.findUnique({ where: { id: sourceMessageId } });
                    if (sourceMsg) {
                        const sourceParsed = JSON.parse(sourceMsg.content);
                        await this.prisma.chatMessage.update({
                            where: { id: sourceMessageId },
                            data: { content: JSON.stringify({ ...sourceParsed, undoneAt: new Date().toISOString() }) },
                        });
                    }
                }
                catch (err) {
                    this.logger.warn(`[ai/chat] failed to stamp undoneAt on source message ${sourceMessageId}: ${err}`);
                }
            }
        }
        const lang = await this.detectConversationLanguage(conversationId, userId);
        const confirmText = result.success
            ? (pendingData.actionType === 'undo_last_action'
                ? this.promptBuilder.getUndoConfirmText(lang, result.data || {})
                : this.promptBuilder.getConfirmText(lang, this.promptBuilder.buildActionSummary(pendingData.actionType, pendingData.data, lang)))
            : this.promptBuilder.getFailText(lang, result.errorMessage);
        const assistantMsg = await this.prisma.chatMessage.create({
            data: {
                conversationId,
                role: 'assistant',
                content: confirmText,
                mentionedUserIds: [],
            },
        });
        return {
            message: confirmText,
            conversationId,
            actionResult: result,
            assistantMessageId: assistantMsg.id,
            assistantCreatedAt: assistantMsg.createdAt.toISOString(),
        };
    }
    async rejectAction(userId, conversationId, actionId, reason, accountId) {
        const conversation = await this.prisma.chatConversation.findFirst({
            where: { id: conversationId, accountId, OR: [{ isShared: true }, { userId }] },
        });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        const pendingMessage = await this.prisma.chatMessage.findFirst({
            where: {
                conversationId,
                role: 'pending_action',
                senderUserId: userId,
            },
            orderBy: { createdAt: 'desc' },
        });
        if (!pendingMessage) {
            throw new common_1.NotFoundException('Pending action not found');
        }
        const pendingData = JSON.parse(pendingMessage.content);
        if (pendingData.id !== actionId) {
            throw new common_1.NotFoundException('Pending action not found');
        }
        await this.prisma.chatMessage.update({
            where: { id: pendingMessage.id },
            data: {
                role: 'action_rejected',
                content: JSON.stringify({ ...pendingData, status: 'rejected', reason }),
            },
        });
        const lang = await this.detectConversationLanguage(conversationId, userId);
        const rejectText = this.promptBuilder.getRejectText(lang);
        const assistantMsg = await this.prisma.chatMessage.create({
            data: {
                conversationId,
                role: 'assistant',
                content: rejectText,
                mentionedUserIds: [],
            },
        });
        return {
            message: rejectText,
            conversationId,
            assistantMessageId: assistantMsg.id,
            assistantCreatedAt: assistantMsg.createdAt.toISOString(),
        };
    }
    async detectConversationLanguage(conversationId, userId) {
        const [recentMessages, user] = await Promise.all([
            this.prisma.chatMessage.findMany({
                where: { conversationId, role: 'user' },
                orderBy: { createdAt: 'desc' },
                take: 3,
                select: { content: true },
            }),
            this.prisma.user.findUnique({ where: { id: userId }, select: { language: true } }),
        ]);
        const allText = recentMessages.map((m) => m.content).join(' ');
        return this.promptBuilder.detectUserLanguage(allText, [], user?.language);
    }
    async findLastUndoableAction(conversationId) {
        const last = await this.prisma.chatMessage.findFirst({
            where: { conversationId, role: 'action_executed' },
            orderBy: { createdAt: 'desc' },
        });
        if (!last)
            return { status: 'nothing' };
        let parsed;
        try {
            parsed = JSON.parse(last.content);
        }
        catch {
            return { status: 'nothing' };
        }
        if (!parsed || parsed.undoneAt || !parsed.result?.success)
            return { status: 'nothing' };
        if (!UNDOABLE_ACTION_TYPES.has(parsed.actionType))
            return { status: 'nothing' };
        const ageMs = Date.now() - last.createdAt.getTime();
        if (ageMs > UNDO_WINDOW_MS)
            return { status: 'stale' };
        return { status: 'ok', messageId: last.id, actionType: parsed.actionType, result: parsed.result };
    }
    async handleUndoLastActionRequest(conversation, systemPrompt, history, userMessage, aiModel, accountId, userId, uiLanguage) {
        const lookup = await this.findLastUndoableAction(conversation.id);
        if (lookup.status !== 'ok') {
            const lang = this.promptBuilder.detectUserLanguage(userMessage, history, uiLanguage);
            const text = this.promptBuilder.getUndoUnavailableText(lang, lookup.status);
            const assistantMsg = await this.prisma.chatMessage.create({
                data: { conversationId: conversation.id, role: 'assistant', content: text, mentionedUserIds: [] },
            });
            return {
                message: text,
                conversationId: conversation.id,
                assistantMessageId: assistantMsg.id,
                assistantCreatedAt: assistantMsg.createdAt.toISOString(),
            };
        }
        const od = lookup.result.data || {};
        const undoArgs = {
            sourceMessageId: lookup.messageId,
            originalActionType: lookup.actionType,
            originalResultData: od,
            amount: typeof od.amount === 'number' ? od.amount : undefined,
            currencyCode: typeof od.currencyCode === 'string' ? od.currencyCode : undefined,
            categoryName: typeof od.category === 'string' ? od.category : undefined,
            date: typeof od.date === 'string' ? od.date : undefined,
            description: typeof od.description === 'string' ? od.description : undefined,
        };
        return this.handleWriteActionRequest(conversation, 'undo_last_action', undoArgs, systemPrompt, history, userMessage, aiModel, accountId, userId, uiLanguage);
    }
    async handleWriteActionRequest(conversation, actionType, args, systemPrompt, history, userMessage, aiModel, accountId, userId, uiLanguage) {
        const displaySummary = this.promptBuilder.buildActionSummary(actionType, args);
        const pendingAction = {
            id: (0, crypto_1.randomUUID)(),
            actionType,
            data: args,
            displaySummary,
        };
        await this.prisma.chatMessage.create({
            data: {
                conversationId: conversation.id,
                role: 'pending_action',
                content: JSON.stringify({ ...pendingAction, accountId }),
                senderUserId: userId,
                mentionedUserIds: [],
            },
        });
        const lang = this.promptBuilder.detectUserLanguage(userMessage, history, uiLanguage);
        const confirmMessage = this.promptBuilder.getConfirmPromptText(lang, this.promptBuilder.buildActionSummary(actionType, args, lang));
        const confirmMsg = await this.prisma.chatMessage.create({
            data: {
                conversationId: conversation.id,
                role: 'assistant',
                content: confirmMessage,
                mentionedUserIds: [],
            },
        });
        return {
            message: confirmMessage,
            conversationId: conversation.id,
            pendingAction,
            assistantMessageId: confirmMsg.id,
            assistantCreatedAt: confirmMsg.createdAt.toISOString(),
        };
    }
};
exports.ChatActionLifecycleService = ChatActionLifecycleService;
exports.ChatActionLifecycleService = ChatActionLifecycleService = ChatActionLifecycleService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        prompt_builder_service_1.PromptBuilder,
        ai_tools_service_1.AiToolsService])
], ChatActionLifecycleService);
//# sourceMappingURL=chat-action-lifecycle.service.js.map