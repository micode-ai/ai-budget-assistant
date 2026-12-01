import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
export declare class ChatConversationService {
    private readonly prisma;
    private readonly cache;
    constructor(prisma: PrismaService, cache: CacheService);
    private presenceKey;
    touchPresence(conversationId: string, userId: string): Promise<void>;
    isPresent(conversationId: string, userId: string): Promise<boolean>;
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
    setConversationShared(userId: string, conversationId: string, accountId: string | undefined, _accountRole: string | undefined, isShared: boolean): Promise<{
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
}
