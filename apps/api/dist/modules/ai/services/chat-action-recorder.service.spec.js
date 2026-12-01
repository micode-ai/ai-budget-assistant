"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const config_1 = require("@nestjs/config");
const chat_action_recorder_service_1 = require("./chat-action-recorder.service");
const chat_action_lifecycle_service_1 = require("./chat-action-lifecycle.service");
const prisma_service_1 = require("../../../database/prisma.service");
const ai_tools_service_1 = require("./ai-tools.service");
const prompt_builder_service_1 = require("./prompt-builder.service");
const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
        chat: { completions: { create: mockChatCreate } },
    })),
}));
function makePrisma() {
    return {
        chatConversation: { findFirst: jest.fn(), create: jest.fn() },
        chatMessage: { create: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
    };
}
const RESULT_DATA = {
    id: 'exp-1',
    amount: 42.5,
    currencyCode: 'PLN',
    description: 'Biedronka',
    category: 'Groceries',
    date: '2026-07-07',
};
describe('ChatActionRecorderService.recordExternalWrite', () => {
    it('reuses the given conversation when it exists and belongs to the caller', async () => {
        const prisma = makePrisma();
        prisma.chatConversation.findFirst.mockResolvedValue({ id: 'conv-1' });
        prisma.chatMessage.create.mockResolvedValue({ id: 'msg-1' });
        const service = new chat_action_recorder_service_1.ChatActionRecorderService(prisma);
        const conversationId = await service.recordExternalWrite({
            userId: 'user-1',
            accountId: 'acc-1',
            conversationId: 'conv-1',
            actionType: 'create_expense',
            resultData: RESULT_DATA,
        });
        expect(conversationId).toBe('conv-1');
        expect(prisma.chatConversation.findFirst).toHaveBeenCalledWith({
            where: { id: 'conv-1', userId: 'user-1', accountId: 'acc-1' },
            select: { id: true },
        });
        expect(prisma.chatConversation.create).not.toHaveBeenCalled();
        expect(prisma.chatMessage.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ conversationId: 'conv-1', role: 'action_executed', mentionedUserIds: [] }),
        });
    });
    it('creates a fresh conversation when none was given', async () => {
        const prisma = makePrisma();
        prisma.chatConversation.create.mockResolvedValue({ id: 'conv-new' });
        prisma.chatMessage.create.mockResolvedValue({ id: 'msg-1' });
        const service = new chat_action_recorder_service_1.ChatActionRecorderService(prisma);
        const conversationId = await service.recordExternalWrite({
            userId: 'user-1',
            accountId: 'acc-1',
            conversationId: null,
            actionType: 'create_expense',
            resultData: RESULT_DATA,
        });
        expect(conversationId).toBe('conv-new');
        expect(prisma.chatConversation.findFirst).not.toHaveBeenCalled();
        expect(prisma.chatConversation.create).toHaveBeenCalledWith({
            data: { userId: 'user-1', accountId: 'acc-1', isShared: false, title: 'Biedronka' },
        });
        expect(prisma.chatMessage.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ conversationId: 'conv-new' }),
        });
    });
    it('does not reuse a conversation the caller opened for a different account', async () => {
        const prisma = makePrisma();
        prisma.chatConversation.findFirst.mockResolvedValue(null);
        prisma.chatConversation.create.mockResolvedValue({ id: 'conv-acc-1' });
        prisma.chatMessage.create.mockResolvedValue({ id: 'msg-1' });
        const service = new chat_action_recorder_service_1.ChatActionRecorderService(prisma);
        const conversationId = await service.recordExternalWrite({
            userId: 'user-1',
            accountId: 'acc-1',
            conversationId: 'conv-of-acc-2',
            actionType: 'create_expense',
            resultData: RESULT_DATA,
        });
        expect(prisma.chatConversation.findFirst.mock.calls[0][0].where).toEqual({ id: 'conv-of-acc-2', userId: 'user-1', accountId: 'acc-1' });
        expect(conversationId).toBe('conv-acc-1');
        expect(prisma.chatConversation.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ userId: 'user-1', accountId: 'acc-1' }),
        });
    });
    it('creates a fresh conversation when the given id belongs to another user', async () => {
        const prisma = makePrisma();
        prisma.chatConversation.findFirst.mockResolvedValue(null);
        prisma.chatConversation.create.mockResolvedValue({ id: 'conv-new-2' });
        prisma.chatMessage.create.mockResolvedValue({ id: 'msg-1' });
        const service = new chat_action_recorder_service_1.ChatActionRecorderService(prisma);
        const conversationId = await service.recordExternalWrite({
            userId: 'user-1',
            accountId: 'acc-1',
            conversationId: 'someone-elses-conversation',
            actionType: 'create_income',
            resultData: { ...RESULT_DATA, id: 'inc-1' },
        });
        expect(conversationId).toBe('conv-new-2');
        expect(prisma.chatConversation.create).toHaveBeenCalledTimes(1);
    });
    it('falls back to a generic title when the write has no description', async () => {
        const prisma = makePrisma();
        prisma.chatConversation.create.mockResolvedValue({ id: 'conv-x' });
        prisma.chatMessage.create.mockResolvedValue({ id: 'msg-1' });
        const service = new chat_action_recorder_service_1.ChatActionRecorderService(prisma);
        await service.recordExternalWrite({
            userId: 'user-1',
            accountId: 'acc-1',
            conversationId: undefined,
            actionType: 'create_income',
            resultData: { id: 'inc-1', amount: 3000, currencyCode: 'PLN' },
        });
        expect(prisma.chatConversation.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ title: 'Income' }),
        });
    });
    it('writes a content shape findLastUndoableAction accepts (fed through the real parsing path)', async () => {
        const prisma = makePrisma();
        prisma.chatConversation.create.mockResolvedValue({ id: 'conv-1' });
        let recordedContent = '';
        prisma.chatMessage.create.mockImplementation(async ({ data }) => {
            recordedContent = data.content;
            return { id: 'msg-1' };
        });
        const recorder = new chat_action_recorder_service_1.ChatActionRecorderService(prisma);
        await recorder.recordExternalWrite({
            userId: 'user-1',
            accountId: 'acc-1',
            conversationId: null,
            actionType: 'create_expense',
            resultData: RESULT_DATA,
        });
        expect(recordedContent).toBeTruthy();
        mockChatCreate.mockReset();
        const lifecyclePrisma = {
            chatConversation: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), findMany: jest.fn(), delete: jest.fn() },
            chatConversationPin: { createMany: jest.fn(), deleteMany: jest.fn() },
            chatMessage: {
                create: jest.fn().mockResolvedValue({ id: 'am1', createdAt: new Date() }),
                findFirst: jest.fn().mockResolvedValue({ id: 'am-recorded', createdAt: new Date(), content: recordedContent }),
                findUnique: jest.fn(),
                findMany: jest.fn().mockResolvedValue([]),
                update: jest.fn(),
                deleteMany: jest.fn(),
            },
        };
        const aiTools = { getToolDefinitions: () => [], isWriteAction: (name) => name === 'undo_last_action', executeAction: jest.fn(), executeWithCache: jest.fn() };
        const moduleRef = await testing_1.Test.createTestingModule({
            providers: [
                chat_action_lifecycle_service_1.ChatActionLifecycleService,
                { provide: config_1.ConfigService, useValue: { get: () => 'sk-test' } },
                { provide: prisma_service_1.PrismaService, useValue: lifecyclePrisma },
                { provide: ai_tools_service_1.AiToolsService, useValue: aiTools },
                { provide: prompt_builder_service_1.PromptBuilder, useValue: {
                        buildSystemPrompt: () => 'SYS',
                        detectLanguage: () => 'English',
                        detectUserLanguage: () => 'English',
                        buildActionSummary: () => 'summary',
                        getConfirmText: () => 'ok',
                        getConfirmPromptText: () => 'confirm?',
                        getFailText: (_lang, err) => `fail: ${err}`,
                        getRejectText: () => 'rejected',
                        getUndoConfirmText: () => 'undone',
                        getUndoUnavailableText: (_lang, kind) => `nothing-to-undo:${kind}`,
                    } },
            ],
        }).compile();
        const lifecycle = moduleRef.get(chat_action_lifecycle_service_1.ChatActionLifecycleService);
        const res = await lifecycle.handleUndoLastActionRequest({ id: 'conv-1' }, 'SYS', [], 'undo that', 'gpt-4o', 'acc-1', 'user-1', 'English');
        expect(res.pendingAction).toMatchObject({ actionType: 'undo_last_action' });
        expect(res.pendingAction.data).toMatchObject({
            sourceMessageId: 'am-recorded',
            originalActionType: 'create_expense',
            amount: 42.5,
            currencyCode: 'PLN',
            categoryName: 'Groceries',
            description: 'Biedronka',
        });
    });
});
//# sourceMappingURL=chat-action-recorder.service.spec.js.map