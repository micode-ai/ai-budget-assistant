import { ConfigService } from '@nestjs/config';
import type { SupportMessage } from '@prisma/client';
import type { SupportMessageView, SupportThreadView } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { AdminGateway } from '../admin/admin.gateway';
import { SupportTranslationService } from './support-translation.service';
import { SupportForwarder } from './support-forwarder';
import { SendSupportMessageDto } from './dto';
export declare function toSupportMessageView(m: Pick<SupportMessage, 'id' | 'author' | 'body' | 'bodyLang' | 'translatedBody' | 'translatedLang' | 'readAt' | 'createdAt'>): SupportMessageView;
export declare class SupportService {
    private readonly prisma;
    private readonly cache;
    private readonly config;
    private readonly translation;
    private readonly adminGateway?;
    private readonly forwarder?;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, config: ConfigService, translation: SupportTranslationService, adminGateway?: (AdminGateway | null) | undefined, forwarder?: (SupportForwarder | null) | undefined);
    getThreadForUser(userId: string, before?: string, limit?: number): Promise<SupportThreadView>;
    sendUserMessage(userId: string, dto: SendSupportMessageDto): Promise<SupportMessageView>;
    markReadByUser(userId: string): Promise<void>;
    setAutoTranslate(userId: string, value: boolean): Promise<void>;
    private getOrCreateThread;
    private notifyDeveloper;
}
