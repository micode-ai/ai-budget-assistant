import { PrismaService } from '../../../database/prisma.service';
import { AiToolsService } from './ai-tools.service';
import { PromptBuilder } from './prompt-builder.service';
import type { ChatActionType, ChatActionResult, ChatPendingAction } from '@budget/shared-types';
export declare const PENDING_ACTION_TTL_SEC = 1800;
export declare class ChatActionLifecycleService {
    private readonly prisma;
    private readonly promptBuilder;
    private readonly aiToolsService;
    private readonly logger;
    constructor(prisma: PrismaService, promptBuilder: PromptBuilder, aiToolsService: AiToolsService);
    confirmAction(userId: string, conversationId: string, actionId: string, accountId?: string): Promise<{
        message: string;
        conversationId: string;
        actionResult: ChatActionResult;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    rejectAction(userId: string, conversationId: string, actionId: string, reason?: string, accountId?: string): Promise<{
        message: string;
        conversationId: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    private detectConversationLanguage;
    private findLastUndoableAction;
    handleUndoLastActionRequest(conversation: {
        id: string;
    }, systemPrompt: string, history: Array<{
        role: 'user' | 'assistant' | 'system';
        content: string;
    }>, userMessage: string, aiModel: string, accountId: string | undefined, userId: string, uiLanguage?: string | null): Promise<{
        message: string;
        conversationId: string;
        pendingAction: ChatPendingAction;
        assistantMessageId: string;
        assistantCreatedAt: string;
    } | {
        message: string;
        conversationId: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    handleWriteActionRequest(conversation: {
        id: string;
    }, actionType: ChatActionType, args: Record<string, unknown>, systemPrompt: string, history: Array<{
        role: 'user' | 'assistant' | 'system';
        content: string;
    }>, userMessage: string, aiModel: string, accountId?: string, userId?: string, uiLanguage?: string | null): Promise<{
        message: string;
        conversationId: string;
        pendingAction: ChatPendingAction;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
}
