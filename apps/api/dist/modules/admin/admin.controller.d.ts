import { Request } from 'express';
import { AdminService } from './admin.service';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminNotificationService } from './admin-notification.service';
import { ReferralsService } from '../referrals/referrals.service';
import { AdminInvestorMetricsService } from './admin-investor-metrics.service';
import { AdminActivationService } from './admin-activation.service';
import { AdminGroupMetricsService } from './admin-group-metrics.service';
interface AdminRequest extends Request {
    user: {
        id: string;
        email: string;
        name: string;
    };
}
export declare class AdminController {
    private readonly adminService;
    private readonly adminAnalyticsService;
    private readonly adminNotificationService;
    private readonly referralsService;
    private readonly investorMetricsService;
    private readonly groupMetricsService;
    private readonly activationService;
    constructor(adminService: AdminService, adminAnalyticsService: AdminAnalyticsService, adminNotificationService: AdminNotificationService, referralsService: ReferralsService, investorMetricsService: AdminInvestorMetricsService, groupMetricsService: AdminGroupMetricsService, activationService: AdminActivationService);
    private getIp;
    getDashboard(startDate?: string, endDate?: string): Promise<import("@budget/shared-types").AdminDashboardResponse>;
    getInvestorMetrics(months?: string, weeks?: string, activationDays?: string): Promise<import("@budget/shared-types").AdminInvestorMetricsResponse>;
    getActivationReport(weeks?: string, includeInternal?: string): Promise<import("@budget/shared-types").AdminActivationReportResponse>;
    getUsers(page?: string, limit?: string, search?: string, tier?: string, billing?: string, isActive?: string, sortBy?: string, order?: 'asc' | 'desc'): Promise<{
        data: {
            expenseCount: number;
            subscription: {
                tier: import(".prisma/client").$Enums.SubscriptionTier;
                status: import(".prisma/client").$Enums.SubscriptionStatus;
                aiRequestsUsed: number;
            } | null;
            isComplimentary: boolean;
            id: string;
            name: string;
            email: string;
            currencyCode: string;
            createdAt: Date;
            lastSyncAt: Date | null;
            isActive: boolean;
            appVersion: string | null;
            language: string;
            appPlatform: string | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    getUserDetail(id: string): Promise<{
        isComplimentary: boolean;
        accounts: {
            id: string;
            name: string;
            type: import(".prisma/client").$Enums.AccountType;
            role: import(".prisma/client").$Enums.AccountRole;
            currencyCode: string;
            isActive: boolean;
            tripStatus: import(".prisma/client").$Enums.TripStatus | null;
        }[];
        accountMembers: undefined;
        aiUsage: {
            userId: string;
            userName: string;
            userEmail: string;
            tier: import("@budget/shared-types").AdminUserUsageItem["tier"];
            totalCostUnits: number;
            estimatedCostUsd: number;
            requestCount: number;
            byFeature: {
                featureType: string;
                costUnits: number;
                estimatedCostUsd: number;
                count: number;
            }[];
        };
        recentExpenses: {
            id: string;
            amount: number;
            currencyCode: string;
            description: string | null;
            categoryName: string | null;
            date: string;
            source: string;
        }[];
        recentIncomes: {
            id: string;
            amount: number;
            currencyCode: string;
            description: string | null;
            date: string;
        }[];
        id: string;
        name: string;
        email: string;
        currencyCode: string;
        timezone: string;
        aiResponseMode: string;
        aiModel: string;
        createdAt: Date;
        lastSyncAt: Date | null;
        subscription: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            tier: import(".prisma/client").$Enums.SubscriptionTier;
            status: import(".prisma/client").$Enums.SubscriptionStatus;
            stripeCustomerId: string | null;
            stripeSubscriptionId: string | null;
            stripePriceId: string | null;
            currentPeriodStart: Date | null;
            currentPeriodEnd: Date | null;
            cancelAtPeriodEnd: boolean;
            canceledAt: Date | null;
            trialStart: Date | null;
            trialEnd: Date | null;
            aiRequestsUsed: number;
            aiRequestsResetAt: Date;
            customAiLimit: number | null;
            bonusAiRequests: number;
            leafletPagesUsed: number;
        } | null;
        isActive: boolean;
        language: string;
        pushToken: string | null;
        weeklyEmailEnabled: boolean;
        monthlyDigestEnabled: boolean;
    }>;
    updateUser(id: string, body: {
        isActive?: boolean;
        language?: string;
    }, req: AdminRequest): Promise<{
        id: string;
        name: string;
        email: string;
        isActive: boolean;
        language: string;
    }>;
    changeSubscriptionTier(id: string, body: {
        tier: 'free' | 'pro' | 'business';
    }, req: AdminRequest): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        tier: import(".prisma/client").$Enums.SubscriptionTier;
        status: import(".prisma/client").$Enums.SubscriptionStatus;
        stripeCustomerId: string | null;
        stripeSubscriptionId: string | null;
        stripePriceId: string | null;
        currentPeriodStart: Date | null;
        currentPeriodEnd: Date | null;
        cancelAtPeriodEnd: boolean;
        canceledAt: Date | null;
        trialStart: Date | null;
        trialEnd: Date | null;
        aiRequestsUsed: number;
        aiRequestsResetAt: Date;
        customAiLimit: number | null;
        bonusAiRequests: number;
        leafletPagesUsed: number;
    }>;
    setCustomAiLimit(id: string, body: {
        customAiLimit: number | null;
    }, req: AdminRequest): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        tier: import(".prisma/client").$Enums.SubscriptionTier;
        status: import(".prisma/client").$Enums.SubscriptionStatus;
        stripeCustomerId: string | null;
        stripeSubscriptionId: string | null;
        stripePriceId: string | null;
        currentPeriodStart: Date | null;
        currentPeriodEnd: Date | null;
        cancelAtPeriodEnd: boolean;
        canceledAt: Date | null;
        trialStart: Date | null;
        trialEnd: Date | null;
        aiRequestsUsed: number;
        aiRequestsResetAt: Date;
        customAiLimit: number | null;
        bonusAiRequests: number;
        leafletPagesUsed: number;
    }>;
    deleteOrDeactivateUser(id: string, permanent: string, req: AdminRequest): Promise<unknown>;
    sendPush(body: {
        userIds: string[];
        title: string;
        body: string;
    }, req: AdminRequest): Promise<{
        recipientCount: number;
        successCount: number;
        failCount: number;
    }>;
    sendEmail(body: {
        userIds: string[];
        subject: string;
        html: string;
    }, req: AdminRequest): Promise<{
        recipientCount: number;
        successCount: number;
        failCount: number;
    }>;
    sendBroadcast(body: {
        type: 'push' | 'email';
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
    }, req: AdminRequest): Promise<{
        recipientCount: number;
        successCount: number;
        failCount: number;
    }>;
    getNotificationHistory(page?: string, limit?: string, userId?: string): Promise<{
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
            filters: import("@prisma/client/runtime/library").JsonValue | null;
            recipientCount: number;
            successCount: number;
            failCount: number;
            subject: string | null;
            recipientIds: import("@prisma/client/runtime/library").JsonValue | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    scheduleNotification(body: {
        type: 'push' | 'email';
        title?: string;
        subject?: string;
        body: string;
        scheduledAt: string;
        userIds?: string[];
        filters?: Record<string, unknown>;
    }, req: AdminRequest): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        title: string | null;
        body: string;
        status: string;
        adminId: string | null;
        filters: import("@prisma/client/runtime/library").JsonValue | null;
        subject: string | null;
        userIds: import("@prisma/client/runtime/library").JsonValue | null;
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
        filters: import("@prisma/client/runtime/library").JsonValue | null;
        subject: string | null;
        userIds: import("@prisma/client/runtime/library").JsonValue | null;
        scheduledAt: Date;
        executedAt: Date | null;
    })[]>;
    cancelScheduledNotification(id: string, req: AdminRequest): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        title: string | null;
        body: string;
        status: string;
        adminId: string | null;
        filters: import("@prisma/client/runtime/library").JsonValue | null;
        subject: string | null;
        userIds: import("@prisma/client/runtime/library").JsonValue | null;
        scheduledAt: Date;
        executedAt: Date | null;
    }>;
    getAnalyticsOverview(): Promise<{
        newUsersToday: number;
        newUsersThisWeek: number;
        newUsersThisMonth: number;
        activeUsersToday: number;
        activeUsersThisWeek: number;
        mrr: number;
        mrrChange: number;
        totalRevenue: number;
        compedUsers: number;
        compedMrrUsd: number;
        dailyRegistrations: {
            date: string;
            count: number;
        }[];
    }>;
    getAiUsageTrends(startDate?: string, endDate?: string): Promise<{
        date: string;
        totalCost: number;
        totalRequests: number;
        byFeature: Record<string, {
            cost: number;
            count: number;
        }>;
    }[]>;
    getSubscriptionStats(): Promise<{
        distribution: {
            free: number;
            pro: number;
            business: number;
            trialing: number;
        };
        mrr: number;
        payingUsers: number;
        compedUsers: number;
        compedMrrUsd: number;
        churnRate: number;
        conversionRate: number;
        recentChanges: {
            id: string;
            adminName: string;
            action: string;
            targetId: string | null;
            details: import("@prisma/client/runtime/library").JsonValue;
            createdAt: string;
        }[];
    }>;
    getAcquisitionBreakdown(days?: string): Promise<import("@budget/shared-types").AdminAcquisitionBreakdownResponse>;
    getGroupMetrics(days?: string): Promise<import("@budget/shared-types").AdminGroupMetricsResponse>;
    getAuditLog(page?: string, limit?: string, action?: string, adminId?: string, targetType?: string): Promise<{
        data: {
            id: string;
            adminId: string | null;
            adminName: string;
            adminEmail: string;
            action: string;
            targetType: string;
            targetId: string | null;
            details: import("@prisma/client/runtime/library").JsonValue;
            ipAddress: string | null;
            createdAt: string;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    getConfig(): Promise<Record<string, string>>;
    setConfig(body: {
        key: string;
        value: string;
    }): Promise<{
        ok: boolean;
    }>;
    getSystemHealth(): Promise<{
        api: "ok";
        database: "error" | "ok";
        redis: "error" | "ok";
        uptime: number;
        memoryUsage: number;
    }>;
    getReferralStats(): Promise<{
        totalReferrals: number;
        qualifiedReferrals: number;
        expiredReferrals: number;
        pendingReferrals: number;
        qualifiedRate: number;
        totalBonusAiRequests: number;
        activeReferrers: number;
    }>;
    getReferralList(status?: string, page?: string, limit?: string): Promise<{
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
export {};
