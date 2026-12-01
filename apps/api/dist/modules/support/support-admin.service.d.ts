import { ConfigService } from '@nestjs/config';
import type { AdminSupportMessageView, AdminSupportThreadSummary, AdminUpdateSupportThreadDto } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { AdminGateway } from '../admin/admin.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { SupportTranslationService } from './support-translation.service';
import { SupportEmailService } from './support-email.service';
export declare class SupportAdminService {
    private readonly prisma;
    private readonly config;
    private readonly translation;
    private readonly notifications;
    private readonly adminGateway?;
    private readonly supportEmail?;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, translation: SupportTranslationService, notifications: NotificationsService, adminGateway?: (AdminGateway | null) | undefined, supportEmail?: (SupportEmailService | null) | undefined);
    listThreads(filter: 'open' | 'closed' | 'muted'): Promise<AdminSupportThreadSummary[]>;
    getThread(threadId: string): Promise<{
        summary: AdminSupportThreadSummary;
        messages: AdminSupportMessageView[];
    }>;
    reply(threadId: string, body: string, via: 'admin' | 'telegram'): Promise<AdminSupportMessageView>;
    updateThread(threadId: string, dto: AdminUpdateSupportThreadDto): Promise<AdminSupportThreadSummary>;
    retranslate(messageId: string): Promise<AdminSupportMessageView>;
    unreadTotal(): Promise<number>;
    private loadThread;
    private toSummary;
    private emitUnread;
}
