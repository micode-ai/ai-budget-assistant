import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { GroupOwnershipService } from '../groups/group-ownership.service';
import type { AdminUserUsageItem } from '@budget/shared-types';
type SubscriptionTier = 'free' | 'pro' | 'business';
export declare class AdminService {
    private readonly prisma;
    private readonly cacheService;
    private readonly groupOwnership;
    constructor(prisma: PrismaService, cacheService: CacheService, groupOwnership: GroupOwnershipService);
    logAction(adminId: string, action: string, targetType: string, targetId: string | null, details: Record<string, unknown> | null, ipAddress: string | null): Promise<void>;
    getAuditLog(params: {
        page: number;
        limit: number;
        action?: string;
        adminId?: string;
        targetType?: string;
    }): Promise<{
        data: {
            id: string;
            adminId: string | null;
            adminName: string;
            adminEmail: string;
            action: string;
            targetType: string;
            targetId: string | null;
            details: Prisma.JsonValue;
            ipAddress: string | null;
            createdAt: string;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    getUsers(params: {
        page: number;
        limit: number;
        search?: string;
        tier?: string;
        billing?: string;
        isActive?: string;
        sortBy?: string;
        order?: 'asc' | 'desc';
    }): Promise<{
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
    getUserDetail(userId: string): Promise<{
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
            tier: AdminUserUsageItem["tier"];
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
    updateUser(userId: string, data: {
        isActive?: boolean;
        language?: string;
    }): Promise<{
        id: string;
        name: string;
        email: string;
        isActive: boolean;
        language: string;
    }>;
    changeSubscriptionTier(userId: string, tier: SubscriptionTier): Promise<{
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
    setCustomAiLimit(userId: string, customAiLimit: number | null): Promise<{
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
    deactivateUser(userId: string): Promise<unknown>;
    deleteUser(userId: string, adminId: string, ipAddress?: string | null): Promise<{
        id: string;
        email: string;
        name: string;
        deleted: boolean;
    }>;
    getAllConfig(): Promise<Record<string, string>>;
    setConfig(key: string, value: string): Promise<void>;
    getSystemHealth(): Promise<{
        api: "ok";
        database: "error" | "ok";
        redis: "error" | "ok";
        uptime: number;
        memoryUsage: number;
    }>;
}
export {};
