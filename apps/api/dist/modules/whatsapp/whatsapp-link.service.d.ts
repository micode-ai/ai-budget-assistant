import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
export declare class WhatsAppLinkService {
    private readonly prisma;
    private readonly config;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, cache: CacheService);
    generateCode(userId: string, accountId: string): Promise<{
        code: string;
        expiresAt: Date;
        waPhoneNumber: string;
    }>;
    redeemCode(code: string, waPhoneNumber: string, waProfileName?: string): Promise<{
        success: boolean;
        error?: string;
    }>;
    getLink(waPhoneNumber: string): Promise<{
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
        waPhoneNumber: string;
        waProfileName: string | null;
        lastInboundAt: Date | null;
    } | null>;
    getLinkByUserId(userId: string): Promise<{
        id: string;
        defaultAccountId: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        userId: string;
        conversationId: string | null;
        waPhoneNumber: string;
        waProfileName: string | null;
        lastInboundAt: Date | null;
    } | null>;
    unlinkByPhoneNumber(waPhoneNumber: string): Promise<boolean>;
    unlinkByUserId(userId: string): Promise<boolean>;
    updateDefaultAccount(waPhoneNumber: string, accountId: string): Promise<void>;
    updateConversationId(waPhoneNumber: string, conversationId: string): Promise<void>;
    resetConversation(waPhoneNumber: string): Promise<void>;
    updateLastInbound(waPhoneNumber: string): Promise<void>;
}
