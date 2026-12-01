import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare class AdminNotificationService {
    private readonly prisma;
    private readonly mailService;
    private readonly notificationsService;
    private readonly logger;
    constructor(prisma: PrismaService, mailService: MailService, notificationsService: NotificationsService);
    sendPush(adminId: string, userIds: string[], title: string, body: string): Promise<{
        recipientCount: number;
        successCount: number;
        failCount: number;
    }>;
    sendEmail(adminId: string, userIds: string[], subject: string, html: string): Promise<{
        recipientCount: number;
        successCount: number;
        failCount: number;
    }>;
    sendBroadcast(adminId: string, type: 'push' | 'email', params: {
        title?: string;
        subject?: string;
        body: string;
        html?: string;
        filters?: {
            tier?: string;
            isActive?: boolean;
            language?: string;
            activeWithinDays?: number;
        };
    }): Promise<{
        recipientCount: number;
        successCount: number;
        failCount: number;
    }>;
    getNotificationHistory(page: number, limit: number, userId?: string): Promise<{
        data: {
            adminName: string;
            adminEmail: string;
            admin: undefined;
            recipients: {
                id: string;
                name: string;
                email: string;
            }[];
            type: string;
            id: string;
            createdAt: Date;
            body: string | null;
            adminId: string | null;
            filters: Prisma.JsonValue | null;
            recipientCount: number;
            successCount: number;
            failCount: number;
            subject: string | null;
            recipientIds: Prisma.JsonValue | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    scheduleNotification(adminId: string, params: {
        type: 'push' | 'email';
        title?: string;
        subject?: string;
        body: string;
        scheduledAt: string;
        userIds?: string[];
        filters?: Record<string, unknown>;
    }): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        title: string | null;
        body: string;
        status: string;
        adminId: string | null;
        filters: Prisma.JsonValue | null;
        subject: string | null;
        userIds: Prisma.JsonValue | null;
        scheduledAt: Date;
        executedAt: Date | null;
    }>;
    getScheduledNotifications(): Promise<({
        admin: {
            name: string;
        } | null;
    } & {
        type: string;
        id: string;
        createdAt: Date;
        title: string | null;
        body: string;
        status: string;
        adminId: string | null;
        filters: Prisma.JsonValue | null;
        subject: string | null;
        userIds: Prisma.JsonValue | null;
        scheduledAt: Date;
        executedAt: Date | null;
    })[]>;
    cancelScheduledNotification(id: string): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        title: string | null;
        body: string;
        status: string;
        adminId: string | null;
        filters: Prisma.JsonValue | null;
        subject: string | null;
        userIds: Prisma.JsonValue | null;
        scheduledAt: Date;
        executedAt: Date | null;
    }>;
    executeScheduledNotifications(): Promise<void>;
}
