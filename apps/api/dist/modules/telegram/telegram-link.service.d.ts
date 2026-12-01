import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
export declare class TelegramLinkService {
    private readonly prisma;
    private readonly config;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, cache: CacheService);
    generateCode(userId: string, accountId: string): Promise<{
        code: string;
        expiresAt: Date;
        botUsername: string;
    }>;
    redeemCode(code: string, telegramUserId: string, telegramUsername?: string): Promise<{
        success: boolean;
        error?: string;
    }>;
    getLink(telegramUserId: string): Promise<{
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
        telegramUserId: string;
        telegramUsername: string | null;
        conversationId: string | null;
    } | null>;
    getLinkByUserId(userId: string): Promise<{
        id: string;
        defaultAccountId: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        userId: string;
        telegramUserId: string;
        telegramUsername: string | null;
        conversationId: string | null;
    } | null>;
    unlinkByTelegramId(telegramUserId: string): Promise<boolean>;
    unlinkByUserId(userId: string): Promise<boolean>;
    updateDefaultAccount(telegramUserId: string, accountId: string): Promise<void>;
    updateConversationId(telegramUserId: string, conversationId: string): Promise<void>;
    resetConversation(telegramUserId: string): Promise<void>;
}
