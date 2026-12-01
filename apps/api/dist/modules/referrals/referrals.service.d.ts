import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { TelegramService } from '../telegram/telegram.service';
export declare class ReferralsService {
    private readonly prisma;
    private readonly configService;
    private readonly notificationsService;
    private readonly mailService;
    private readonly telegramService;
    private readonly logger;
    private readonly stripe;
    constructor(prisma: PrismaService, configService: ConfigService, notificationsService: NotificationsService, mailService: MailService, telegramService: TelegramService);
    private generateRandomCode;
    generateCode(userId: string): Promise<string>;
    applyReferralCode(referredUserId: string, code: string): Promise<void>;
    qualifyPendingReferrals(): Promise<void>;
    private grantReferralBonus;
    checkMilestones(referrerUserId: string, _defaultAccountId?: string | null): Promise<void>;
    private grantStripeCoupon;
    getStats(userId: string): Promise<{
        referralCode: string;
        totalReferrals: number;
        qualifiedReferrals: number;
        pendingReferrals: number;
        bonusAiRequests: number;
        nextMilestone: {
            count: number;
            reward: string;
        } | null;
    }>;
    getList(userId: string): Promise<{
        id: string;
        referredName: string;
        status: import(".prisma/client").$Enums.ReferralStatus;
        createdAt: string;
        qualifiedAt: string | null;
    }[]>;
    getAdminStats(): Promise<{
        totalReferrals: number;
        qualifiedReferrals: number;
        expiredReferrals: number;
        pendingReferrals: number;
        qualifiedRate: number;
        totalBonusAiRequests: number;
        activeReferrers: number;
    }>;
    getAdminList(options: {
        status?: string;
        page?: number;
        limit?: number;
    }): Promise<{
        data: {
            id: string;
            referrer: {
                name: string;
                email: string;
            };
            referred: {
                name: string;
                email: string;
            };
            code: string;
            status: import(".prisma/client").$Enums.ReferralStatus;
            bonusGranted: boolean;
            createdAt: string;
            qualifiedAt: string | null;
        }[];
        total: number;
        page: number;
        totalPages: number;
    }>;
}
