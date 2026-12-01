import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { UserContextBuilder } from './user-context-builder.service';
import { AiToolsService } from './ai-tools.service';
import { PromptBuilder } from './prompt-builder.service';
import { ChatConversationService } from './chat-conversation.service';
import { ChatActionLifecycleService } from './chat-action-lifecycle.service';
import type { ChatChartAttachment } from '@budget/shared-types';
export declare class ChatService {
    private readonly configService;
    private readonly prisma;
    private readonly notifications;
    private readonly userContextBuilder;
    private readonly aiToolsService;
    private readonly promptBuilder;
    private readonly chatConversationService;
    private readonly chatActionLifecycle;
    private readonly openai;
    private readonly logger;
    constructor(configService: ConfigService, prisma: PrismaService, notifications: NotificationsService, userContextBuilder: UserContextBuilder, aiToolsService: AiToolsService, promptBuilder: PromptBuilder, chatConversationService: ChatConversationService, chatActionLifecycle: ChatActionLifecycleService);
    private getEncryptionTier;
    touchPresence(conversationId: string, userId: string): Promise<void>;
    isPresent(conversationId: string, userId: string): Promise<boolean>;
    private sanitizeName;
    chat(userId: string, message: string, conversationId?: string, accountId?: string, accountName?: string | null, accountRole?: string, userName?: string | null, mentions?: Array<{
        userId: string;
    }>, initialIsShared?: boolean, opts?: {
        supportsChartAttachments?: boolean;
    }): Promise<{
        message: string;
        conversationId: string | null;
        aiResponded: boolean;
        encryptionRestricted: boolean;
        userMessageId?: undefined;
        userMessageCreatedAt?: undefined;
        assistantMessageId?: undefined;
        assistantCreatedAt?: undefined;
    } | {
        message: string;
        conversationId: any;
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        encryptionRestricted?: undefined;
        assistantMessageId?: undefined;
        assistantCreatedAt?: undefined;
    } | {
        message: string;
        conversationId: any;
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
        encryptionRestricted?: undefined;
    } | {
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        message: string;
        conversationId: string;
        pendingAction: import("@budget/shared-types").ChatPendingAction;
        assistantMessageId: string;
        assistantCreatedAt: string;
        encryptionRestricted?: undefined;
    } | {
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
        attachment?: ChatChartAttachment | undefined;
        message: string;
        conversationId: string;
        actionResult: import("@budget/shared-types").ChatActionResult;
        encryptionRestricted?: undefined;
    }>;
    confirmAction(userId: string, conversationId: string, actionId: string, accountId?: string): Promise<{
        message: string;
        conversationId: string;
        actionResult: import("@budget/shared-types").ChatActionResult;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    rejectAction(userId: string, conversationId: string, actionId: string, reason?: string, accountId?: string): Promise<{
        message: string;
        conversationId: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    getConversations(userId: string, accountId?: string): Promise<{
        id: any;
        title: any;
        isShared: any;
        isOwner: boolean;
        isPinned: boolean;
        createdAt: any;
        updatedAt: any;
    }[]>;
    getConversationMessages(userId: string, conversationId: string, accountId?: string, since?: string): Promise<any[]>;
    setConversationShared(userId: string, conversationId: string, accountId: string | undefined, accountRole: string | undefined, isShared: boolean): Promise<{
        id: string;
        isShared: boolean;
    }>;
    renameConversation(userId: string, conversationId: string, accountId: string | undefined, title: string): Promise<{
        id: string;
        title: string | null;
    }>;
    deleteConversation(userId: string, conversationId: string, accountId: string | undefined): Promise<void>;
    setConversationPinned(userId: string, conversationId: string, accountId: string | undefined, pinned: boolean): Promise<{
        id: string;
        isPinned: boolean;
    }>;
    pollMessages(userId: string, conversationId: string, accountId: string | undefined, since?: string): Promise<any[]>;
    private semanticFilterExpenses;
    private handleShoppingListAdd;
    private handleShoppingListRemove;
    private handleReadAction;
}
