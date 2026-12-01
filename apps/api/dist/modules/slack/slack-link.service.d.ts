import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
export declare class SlackLinkService {
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService);
    generateCode(userId: string, accountId: string): Promise<{
        code: string;
        expiresAt: Date;
    }>;
    redeemCode(code: string, slackUserId: string, slackTeamId: string, profileName?: string): Promise<{
        success: boolean;
        error?: string;
    }>;
    getLink(slackUserId: string): Promise<{
        accountRole: "owner" | "editor" | "viewer";
        multiAccount: boolean;
        user: {
            id: string;
            name: string;
            currencyCode: string;
            language: string;
        };
        account: {
            id: string;
            name: string;
            currencyCode: string;
        };
        id: string;
        defaultAccountId: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        userId: string;
        conversationId: string | null;
        lastInboundAt: Date | null;
        slackUserId: string;
        slackTeamId: string;
        slackProfileName: string | null;
    } | null>;
    getLinkByUserId(userId: string): Promise<{
        id: string;
        defaultAccountId: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        userId: string;
        conversationId: string | null;
        lastInboundAt: Date | null;
        slackUserId: string;
        slackTeamId: string;
        slackProfileName: string | null;
    } | null>;
    unlinkBySlackId(slackUserId: string): Promise<boolean>;
    unlinkByUserId(userId: string): Promise<boolean>;
    updateDefaultAccount(slackUserId: string, accountId: string): Promise<void>;
    updateConversationId(slackUserId: string, conversationId: string): Promise<void>;
    resetConversation(slackUserId: string): Promise<void>;
    updateLastInbound(slackUserId: string): Promise<void>;
}
