import { PrismaService } from '../../database/prisma.service';
import { SubscriptionsService } from './subscriptions.service';
type SubscriptionRecord = NonNullable<Awaited<ReturnType<PrismaService['subscription']['findUnique']>>>;
export declare class UsageTrackingService {
    private readonly prisma;
    private readonly subscriptions;
    private readonly logger;
    constructor(prisma: PrismaService, subscriptions: SubscriptionsService);
    getUsageStats(userId: string): Promise<{
        tier: import(".prisma/client").$Enums.SubscriptionTier;
        aiRequestsUsed: number;
        aiRequestsLimit: number;
        resetAt: string | undefined;
        percentUsed: number;
        isTrialing: boolean;
        bonusAiRequests: number;
    }>;
    getUsageDetails(userId: string, month: number, year: number): Promise<{
        month: number;
        year: number;
        totalCost: number;
        totalRequests: number;
        summary: {
            feature: string;
            count: number;
            totalCost: number;
        }[];
        logs: {
            id: string;
            feature: string;
            cost: number;
            date: string;
        }[];
    }>;
    trackAiUsage(userId: string, featureType: string, costUnits: number, accountId?: string): Promise<void>;
    refundAiUsage(userId: string, featureType: string, costUnits: number, accountId?: string): Promise<void>;
    checkMemberLimit(userId: string, accountId: string): Promise<void>;
    resetUsageIfNeeded(sub: SubscriptionRecord): Promise<void>;
    private logUsage;
    recordAdditionalUsage(userId: string, featureType: string, costUnits: number, accountId?: string): Promise<void>;
    logUsageWithoutLimit(userId: string, featureType: string, costUnits: number): Promise<void>;
}
export {};
