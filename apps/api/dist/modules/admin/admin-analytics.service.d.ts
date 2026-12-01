import { PrismaService } from '../../database/prisma.service';
import type { AdminAcquisitionBreakdownResponse, AdminDashboardResponse } from '@budget/shared-types';
export declare const ESTIMATED_COST_PER_REQUEST: Record<string, number>;
export declare const DEFAULT_COST_PER_REQUEST = 0.01;
export declare function estimateCost(featureType: string, count: number): number;
export declare class AdminAnalyticsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getDashboard(startDate?: string, endDate?: string): Promise<AdminDashboardResponse>;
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
    getAcquisitionBreakdown(days: number): Promise<AdminAcquisitionBreakdownResponse>;
}
