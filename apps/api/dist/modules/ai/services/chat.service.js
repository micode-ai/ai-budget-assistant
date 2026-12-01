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
var ChatService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const notifications_service_1 = require("../../notifications/notifications.service");
const ni18n = require("../../notifications/notification-i18n");
const model_resolver_1 = require("./model-resolver");
const user_context_builder_service_1 = require("./user-context-builder.service");
const ai_tools_service_1 = require("./ai-tools.service");
const prompt_builder_service_1 = require("./prompt-builder.service");
const chat_conversation_service_1 = require("./chat-conversation.service");
const chat_action_lifecycle_service_1 = require("./chat-action-lifecycle.service");
const semantic_filter_1 = require("../utils/semantic-filter");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const financial_month_args_1 = require("../utils/financial-month-args");
let ChatService = ChatService_1 = class ChatService {
    constructor(configService, prisma, notifications, userContextBuilder, aiToolsService, promptBuilder, chatConversationService, chatActionLifecycle) {
        this.configService = configService;
        this.prisma = prisma;
        this.notifications = notifications;
        this.userContextBuilder = userContextBuilder;
        this.aiToolsService = aiToolsService;
        this.promptBuilder = promptBuilder;
        this.chatConversationService = chatConversationService;
        this.chatActionLifecycle = chatActionLifecycle;
        this.logger = new common_1.Logger(ChatService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async getEncryptionTier(accountId) {
        if (!accountId)
            return 0;
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        return account?.encryptionTier ?? 0;
    }
    async touchPresence(conversationId, userId) {
        return this.chatConversationService.touchPresence(conversationId, userId);
    }
    async isPresent(conversationId, userId) {
        return this.chatConversationService.isPresent(conversationId, userId);
    }
    sanitizeName(name) {
        return (name ?? 'Someone').replace(/[\r\n]+/g, ' ').trim().slice(0, 40) || 'Someone';
    }
    async chat(userId, message, conversationId, accountId, accountName, accountRole, userName, mentions, initialIsShared, opts) {
        const encryptionTier = await this.getEncryptionTier(accountId);
        if (encryptionTier >= 2) {
            return {
                message: 'AI chat is unavailable for this account because end-to-end encryption (full mode) is enabled. Financial data is encrypted and cannot be analyzed server-side.',
                conversationId: conversationId || null,
                aiResponded: false,
                encryptionRestricted: true,
            };
        }
        let conversation = null;
        if (conversationId) {
            conversation = await this.prisma.chatConversation.findFirst({
                where: { id: conversationId, accountId, OR: [{ isShared: true }, { userId }] },
                include: { messages: { orderBy: { createdAt: 'desc' }, take: 20 } },
            });
        }
        if (!conversation) {
            conversation = await this.prisma.chatConversation.create({
                data: { userId, accountId: accountId ?? null, isShared: !!initialIsShared, title: message.slice(0, 100) },
                include: { messages: true },
            });
        }
        const members = accountId
            ? await this.prisma.accountMember.findMany({ where: { accountId }, select: { userId: true, user: { select: { name: true } } } })
            : [];
        const nameByUserId = new Map(members.map((m) => [m.userId, m.user?.name ?? 'Someone']));
        const memberIds = new Set(members.map((m) => m.userId));
        const mentionedUserIds = (mentions ?? [])
            .map((m) => m.userId)
            .filter((id) => memberIds.has(id) && id !== userId);
        const userMsg = await this.prisma.chatMessage.create({
            data: { conversationId: conversation.id, role: 'user', content: message, senderUserId: userId, mentionedUserIds },
        });
        if (conversation.isShared && mentionedUserIds.length > 0) {
            const senderName = userName || nameByUserId.get(userId) || 'Someone';
            const preview = message.length > 120 ? message.slice(0, 120) + '…' : message;
            await Promise.allSettled(mentionedUserIds.map(async (mid) => {
                if (await this.chatConversationService.isPresent(conversation.id, mid))
                    return;
                await this.notifications.sendToUser(mid, (lang) => ni18n.chatMentionTitle(lang, { senderName, preview }), (lang) => ni18n.chatMentionBody(lang, { senderName, preview }), { conversationId: conversation.id, accountId }, 'chat_mention');
            }));
            await this.prisma.chatConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
            return {
                message: '',
                conversationId: conversation.id,
                aiResponded: false,
                userMessageId: userMsg.id,
                userMessageCreatedAt: userMsg.createdAt.toISOString(),
            };
        }
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiResponseMode: true, aiModel: true, currencyCode: true, language: true } });
        const responseMode = user?.aiResponseMode || 'balanced';
        const { model: aiModel, maxTokens } = (0, model_resolver_1.resolveAiModel)(user?.aiModel);
        const context = await this.userContextBuilder.build(userId, accountId);
        const prefix = (m) => conversation.isShared && m.role === 'user' && m.senderUserId
            ? `[${this.sanitizeName(nameByUserId.get(m.senderUserId))}]: `
            : '';
        const history = [...conversation.messages]
            .reverse()
            .filter((m) => ['user', 'assistant', 'system'].includes(m.role))
            .map((m) => ({
            role: m.role,
            content: `${prefix(m)}${m.content}`,
        }));
        const currentUserContent = conversation.isShared
            ? `[${this.sanitizeName(userName || nameByUserId.get(userId))}]: ${message}`
            : message;
        const systemPrompt = this.promptBuilder.buildSystemPrompt(context, encryptionTier, responseMode, message, history, accountName, user?.currencyCode, user?.language);
        const response = await this.openai.chat.completions.create({
            model: aiModel,
            messages: [
                { role: 'system', content: systemPrompt },
                ...history,
                { role: 'user', content: currentUserContent },
            ],
            tools: this.aiToolsService.getToolDefinitions().filter((tool) => opts?.supportsChartAttachments || tool.function.name !== 'show_chart'),
            tool_choice: 'auto',
            parallel_tool_calls: false,
            max_tokens: maxTokens,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'chat', response.usage);
        const choice = response.choices[0];
        if (choice?.message?.tool_calls && choice.message.tool_calls.length > 0) {
            const toolCall = choice.message.tool_calls[0];
            const functionName = toolCall.function.name;
            let functionArgs;
            try {
                functionArgs = JSON.parse(toolCall.function.arguments);
            }
            catch {
                functionArgs = {};
            }
            this.logger.log(`[ai/chat] tool=${functionName} argKeys=[${Object.keys(functionArgs).join(',')}]`);
            if (functionName === 'add_to_shopping_list') {
                const r = await this.handleShoppingListAdd(conversation, functionArgs, history, message, accountId, userId, user?.language);
                return { ...r, aiResponded: true, userMessageId: userMsg.id, userMessageCreatedAt: userMsg.createdAt.toISOString() };
            }
            if (functionName === 'remove_from_shopping_list') {
                const r = await this.handleShoppingListRemove(conversation, functionArgs, history, message, accountId, userId, user?.language);
                return { ...r, aiResponded: true, userMessageId: userMsg.id, userMessageCreatedAt: userMsg.createdAt.toISOString() };
            }
            if (this.aiToolsService.isWriteAction(functionName)) {
                if (accountRole === 'viewer') {
                    const lang = this.promptBuilder.detectUserLanguage(message, history, user?.language);
                    const viewerRefusals = {
                        Russian: '🔒 У вас права только для просмотра. Создавать и изменять данные могут редакторы и владельцы аккаунта.',
                        Ukrainian: '🔒 У вас лише права перегляду. Створювати і змінювати дані можуть редактори та власники акаунту.',
                        Belarusian: '🔒 У вас толькі правы прагляду. Ствараць і змяняць дадзеныя могуць рэдактары і ўладальнікі акаўнту.',
                        German: '🔒 Sie haben nur Leserechte. Daten können nur von Editoren und Kontoinhabern erstellt oder geändert werden.',
                        Spanish: '🔒 Solo tienes acceso de lectura. Solo los editores y propietarios pueden crear o modificar datos.',
                        French: '🔒 Vous avez un accès en lecture seule. Seuls les éditeurs et propriétaires peuvent créer ou modifier des données.',
                        Polish: '🔒 Masz tylko dostęp do odczytu. Tworzenie i edycja danych jest możliwa tylko dla edytorów i właścicieli.',
                        Dutch: '🔒 Je hebt alleen leestoegang. Alleen editors en eigenaren kunnen gegevens aanmaken of wijzigen.',
                        'European Portuguese': '🔒 Tem apenas acesso de leitura. Só os editores e os proprietários da conta podem criar ou alterar dados.',
                        'Brazilian Portuguese': '🔒 Você tem apenas acesso de visualização. Somente editores e proprietários da conta podem criar ou alterar dados.',
                        English: '🔒 You have view-only access. Only editors and owners can create or modify data.',
                    };
                    const refusalMsg = viewerRefusals[lang] ?? viewerRefusals['English'];
                    const assistantMsg = await this.prisma.chatMessage.create({
                        data: { conversationId: conversation.id, role: 'assistant', content: refusalMsg, mentionedUserIds: [] },
                    });
                    return {
                        message: refusalMsg,
                        conversationId: conversation.id,
                        aiResponded: true,
                        userMessageId: userMsg.id,
                        userMessageCreatedAt: userMsg.createdAt.toISOString(),
                        assistantMessageId: assistantMsg.id,
                        assistantCreatedAt: assistantMsg.createdAt.toISOString(),
                    };
                }
                if (functionName === 'undo_last_action') {
                    const r = await this.chatActionLifecycle.handleUndoLastActionRequest(conversation, systemPrompt, history, message, aiModel, accountId, userId, user?.language);
                    return { ...r, aiResponded: true, userMessageId: userMsg.id, userMessageCreatedAt: userMsg.createdAt.toISOString() };
                }
                const r = await this.chatActionLifecycle.handleWriteActionRequest(conversation, functionName, functionArgs, systemPrompt, history, message, aiModel, accountId, userId, user?.language);
                return { ...r, aiResponded: true, userMessageId: userMsg.id, userMessageCreatedAt: userMsg.createdAt.toISOString() };
            }
            const readArgs = functionName === 'search_help'
                ? { query: functionArgs.query, language: user?.language ?? undefined }
                : (0, financial_month_args_1.withFinancialMonthDefault)(functionName, functionArgs, context.monthStart);
            const r = await this.handleReadAction(conversation, functionName, readArgs, toolCall, systemPrompt, history, message, accountId, userId, user?.currencyCode);
            return { ...r, aiResponded: true, userMessageId: userMsg.id, userMessageCreatedAt: userMsg.createdAt.toISOString() };
        }
        const assistantMessage = choice?.message?.content || 'I apologize, but I could not generate a response.';
        const tokensUsed = response.usage?.total_tokens || 0;
        const assistantMsg = await this.prisma.chatMessage.create({
            data: { conversationId: conversation.id, role: 'assistant', content: assistantMessage, tokensUsed, mentionedUserIds: [] },
        });
        return {
            message: assistantMessage,
            conversationId: conversation.id,
            aiResponded: true,
            userMessageId: userMsg.id,
            userMessageCreatedAt: userMsg.createdAt.toISOString(),
            assistantMessageId: assistantMsg.id,
            assistantCreatedAt: assistantMsg.createdAt.toISOString(),
        };
    }
    async confirmAction(userId, conversationId, actionId, accountId) {
        return this.chatActionLifecycle.confirmAction(userId, conversationId, actionId, accountId);
    }
    async rejectAction(userId, conversationId, actionId, reason, accountId) {
        return this.chatActionLifecycle.rejectAction(userId, conversationId, actionId, reason, accountId);
    }
    async getConversations(userId, accountId) {
        return this.chatConversationService.getConversations(userId, accountId);
    }
    async getConversationMessages(userId, conversationId, accountId, since) {
        return this.chatConversationService.getConversationMessages(userId, conversationId, accountId, since);
    }
    async setConversationShared(userId, conversationId, accountId, accountRole, isShared) {
        return this.chatConversationService.setConversationShared(userId, conversationId, accountId, accountRole, isShared);
    }
    async renameConversation(userId, conversationId, accountId, title) {
        return this.chatConversationService.renameConversation(userId, conversationId, accountId, title);
    }
    async deleteConversation(userId, conversationId, accountId) {
        return this.chatConversationService.deleteConversation(userId, conversationId, accountId);
    }
    async setConversationPinned(userId, conversationId, accountId, pinned) {
        return this.chatConversationService.setConversationPinned(userId, conversationId, accountId, pinned);
    }
    async pollMessages(userId, conversationId, accountId, since) {
        return this.chatConversationService.pollMessages(userId, conversationId, accountId, since);
    }
    async semanticFilterExpenses(expenses, keyword) {
        if (expenses.length === 0)
            return new Set();
        const deterministic = (0, semantic_filter_1.deterministicMatchIndices)(expenses, keyword);
        const lines = (0, semantic_filter_1.buildCandidateLines)(expenses);
        const prompt = `You are a semantic expense classifier. The user is looking for expenses related to: "${keyword}".

The search term may be written in ANY language and may contain typos, slang, abbreviations, or
grammatical variants (declensions, plural/singular, cases). Interpret it forgivingly — figure out the
intended product/category first, then match.

Below is a numbered list of expense entries, one per line, in the format "N. description [merchant] (category)".
The descriptions can be in a DIFFERENT language than the search term (e.g. Polish receipts).
Return a JSON object with a single key "indices" containing an array of the LINE NUMBERS (integers) of entries semantically related to the intended term.
Consider: synonyms, brand names and sub-brands, product variants, related items, misspellings, and
translations/equivalents in ANY language. Examples: "пиво"/"пивка"/"beeer"/"cerveza"/"biere" all mean beer,
which matches "Piwo Żywiec", "Heineken", "Tyskie", "Lech".
Be inclusive — if in doubt, include the entry. If none match, return {"indices": []}.
Return ONLY valid JSON, e.g. {"indices": [1, 4, 7]}.

Expenses:
${lines}`;
        let llmIndices = new Set();
        try {
            const response = await this.openai.chat.completions.create({
                model: (0, model_resolver_1.resolveCheapModel)(),
                messages: [{ role: 'user', content: prompt }],
                temperature: 0,
                max_tokens: 4096,
                response_format: { type: 'json_object' },
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'chat-semantic-filter', response.usage);
            const raw = response.choices[0]?.message?.content || '{}';
            llmIndices = (0, semantic_filter_1.parseMatchedIndices)(raw, expenses.length);
        }
        catch (err) {
            this.logger.warn(`[ai/semantic-filter] LLM failed, using substring matches only: ${err}`);
        }
        const matchedIds = new Set();
        for (const idx of new Set([...deterministic, ...llmIndices])) {
            const e = expenses[idx - 1];
            if (e)
                matchedIds.add(e.id);
        }
        this.logger.log(`[ai/semantic-filter] keyword="${keyword}" total=${expenses.length} llm=${llmIndices.size} substring=${deterministic.size} matched=${matchedIds.size}`);
        return matchedIds;
    }
    async handleShoppingListAdd(conversation, args, history, userMessage, accountId, userId, uiLanguage) {
        const result = await this.aiToolsService.executeAction('add_to_shopping_list', args, accountId || '', userId || '');
        const lang = this.promptBuilder.detectUserLanguage(userMessage, history, uiLanguage);
        const data = result.data || {};
        const text = result.success
            ? this.promptBuilder.getShoppingListAddText(lang, data.listName ?? '', data.items ?? [])
            : this.promptBuilder.getFailText(lang, result.errorMessage);
        const assistantMsg = await this.prisma.chatMessage.create({
            data: { conversationId: conversation.id, role: 'assistant', content: text, mentionedUserIds: [] },
        });
        return {
            message: text,
            conversationId: conversation.id,
            actionResult: result,
            assistantMessageId: assistantMsg.id,
            assistantCreatedAt: assistantMsg.createdAt.toISOString(),
        };
    }
    async handleShoppingListRemove(conversation, args, history, userMessage, accountId, userId, uiLanguage) {
        const result = await this.aiToolsService.executeAction('remove_from_shopping_list', args, accountId || '', userId || '');
        const lang = this.promptBuilder.detectUserLanguage(userMessage, history, uiLanguage);
        const data = result.data || {};
        const text = result.success
            ? this.promptBuilder.getShoppingListRemoveText(lang, data.removedLabels ?? [], data.notFoundLabels ?? [])
            : this.promptBuilder.getFailText(lang, result.errorMessage);
        const assistantMsg = await this.prisma.chatMessage.create({
            data: { conversationId: conversation.id, role: 'assistant', content: text, mentionedUserIds: [] },
        });
        return {
            message: text,
            conversationId: conversation.id,
            actionResult: result,
            assistantMessageId: assistantMsg.id,
            assistantCreatedAt: assistantMsg.createdAt.toISOString(),
        };
    }
    async handleReadAction(conversation, actionType, args, toolCall, systemPrompt, history, userMessage, accountId, userId, baseCurrency) {
        const result = await this.aiToolsService.executeWithCache(actionType, args, accountId || '', userId || '', baseCurrency || undefined);
        if (actionType === 'get_expenses' &&
            args.descriptionKeyword &&
            result.data &&
            Array.isArray(result.data.matchedExpenses)) {
            const keyword = String(args.descriptionKeyword);
            const data = JSON.parse(JSON.stringify(result.data));
            const allExpenses = data.matchedExpenses;
            const matchedIds = await this.semanticFilterExpenses(allExpenses, keyword);
            const semanticMatched = allExpenses.filter((e) => matchedIds.has(e.id));
            const totalsByCurrency = (0, semantic_filter_1.computeTotalsByCurrency)(semanticMatched);
            result.data = {
                ...data,
                matchedExpenses: semanticMatched,
                recentExpenses: semanticMatched.slice(0, 20),
                matchedByKeyword: keyword,
                totalsByCurrency,
                categoryTotals: (0, semantic_filter_1.computeCategoryTotals)(semanticMatched),
                count: semanticMatched.length,
            };
        }
        const attachment = actionType === 'show_chart' && result.success
            ? result.data?.attachment
            : undefined;
        const toolResultJson = JSON.stringify(actionType === 'show_chart'
            ? { summary: result.data?.summary ?? result.errorMessage ?? '' }
            : result.data || {});
        const followUpResponse = await this.openai.chat.completions.create({
            model: (0, model_resolver_1.resolveCheapModel)(),
            messages: [
                { role: 'system', content: systemPrompt },
                ...history,
                { role: 'user', content: userMessage },
                {
                    role: 'assistant',
                    content: null,
                    tool_calls: [toolCall],
                },
                {
                    role: 'tool',
                    tool_call_id: toolCall.id,
                    content: `IMPORTANT: Present ONLY these exact numbers to the user. Do NOT modify, round, or estimate any values. Label every amount with the currency from its own \`currencyCode\` field (PLN→zł, USD→$, EUR→€, UAH→₴, GBP→£, RUB→₽, or the ISO code) — NEVER show a currency that differs from the amount's currencyCode, and never default to € for non-EUR amounts. If the data has \`fxConverted: true\`, the amounts were already converted into the user's display currency (\`baseCurrency\`) at approximate current exchange rates — present them as-is and add a short note that the conversion is approximate.\n\n${toolResultJson}`,
                },
            ],
            tools: this.aiToolsService.getToolDefinitions(),
            tool_choice: 'none',
            temperature: 0,
            max_tokens: 1000,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'chat-readaction', followUpResponse.usage);
        const summaryText = followUpResponse.choices[0]?.message?.content || 'Here are your results.';
        const tokensUsed = followUpResponse.usage?.total_tokens || 0;
        const assistantMsg = await this.prisma.chatMessage.create({
            data: {
                conversationId: conversation.id,
                role: 'assistant',
                content: summaryText,
                tokensUsed,
                mentionedUserIds: [],
            },
        });
        return {
            message: summaryText,
            conversationId: conversation.id,
            actionResult: result,
            ...(attachment ? { attachment } : {}),
            assistantMessageId: assistantMsg.id,
            assistantCreatedAt: assistantMsg.createdAt.toISOString(),
        };
    }
};
exports.ChatService = ChatService;
exports.ChatService = ChatService = ChatService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        user_context_builder_service_1.UserContextBuilder,
        ai_tools_service_1.AiToolsService,
        prompt_builder_service_1.PromptBuilder,
        chat_conversation_service_1.ChatConversationService,
        chat_action_lifecycle_service_1.ChatActionLifecycleService])
], ChatService);
//# sourceMappingURL=chat.service.js.map