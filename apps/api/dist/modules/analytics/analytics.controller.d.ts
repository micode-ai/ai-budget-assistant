import { AnalyticsService } from './analytics.service';
import { AuthenticatedRequest } from '../../common/types';
import type { DrillDownLevel } from '@budget/shared-types';
export declare class AnalyticsController {
    private readonly analyticsService;
    constructor(analyticsService: AnalyticsService);
    getSummary(req: AuthenticatedRequest, startDate: string, endDate: string): Promise<{
        encryptionRestricted: boolean;
        period: {
            start: string;
            end: string;
        };
        totalIncome: number;
        totalExpenses: number;
        totalDiscountSavings: number;
        netSavings: number;
        expensesByCategory: never[];
        expensesByCurrency: never[];
        topExpenses: never[];
        trends: {
            vsLastPeriod: number;
            vsAverage: number;
        };
    } | {
        period: {
            start: string;
            end: string;
        };
        totalIncome: number;
        totalExpenses: number;
        totalDiscountSavings: number;
        netSavings: number;
        expensesByCategory: {
            categoryId: string;
            categoryName: string;
            amount: number;
            percentage: number;
            count: number;
        }[];
        expensesByCurrency: {
            currencyCode: string;
            totalExpenses: number;
            transactionCount: number;
        }[];
        topExpenses: {
            id: string;
            description: string | null;
            amount: number;
            date: string;
            categoryName: string;
        }[];
        trends: {
            vsLastPeriod: number;
            vsAverage: number;
        };
    }>;
    getItemBreakdown(req: AuthenticatedRequest, startDate: string, endDate: string): Promise<{
        description: string;
        totalSpent: number;
        count: number;
        avgPrice: number;
    }[] | {
        encryptionRestricted: boolean;
        data: never[];
    }>;
    getTrends(req: AuthenticatedRequest, startDate: string, endDate: string): Promise<{
        date: string;
        amount: number;
    }[] | {
        encryptionRestricted: boolean;
        data: never[];
    }>;
    getDrillDown(req: AuthenticatedRequest, body: {
        level: DrillDownLevel;
        parentId?: string;
        startDate: string;
        endDate: string;
        currencyCode?: string;
        locale?: string;
    }): Promise<{
        encryptionRestricted: boolean;
        chart: {
            chartType: "bar";
            title: string;
            data: never[];
            drillDown: {
                enabled: boolean;
                currentLevel: DrillDownLevel;
            };
        };
        breadcrumb: never[];
        transactions?: undefined;
    } | {
        chart: import("@budget/shared-types").ChartConfig;
        breadcrumb: {
            level: DrillDownLevel;
            label: string;
        }[];
        encryptionRestricted?: undefined;
        transactions?: undefined;
    } | {
        chart: import("@budget/shared-types").ChartConfig;
        transactions: {
            id: string;
            description: string;
            amount: number;
            date: string;
            categoryName: string;
            currencyCode: string;
        }[];
        breadcrumb: ({
            level: DrillDownLevel;
            label: string;
            id?: undefined;
        } | {
            level: DrillDownLevel;
            label: string;
            id: string | undefined;
        })[];
        encryptionRestricted?: undefined;
    }>;
    getByTag(req: AuthenticatedRequest, startDate: string, endDate: string): Promise<{
        percentage: number;
        tagId: string;
        tagName: string;
        color: string | null;
        amount: number;
        count: number;
    }[] | {
        encryptionRestricted: boolean;
        data: never[];
    }>;
    getByProject(req: AuthenticatedRequest): Promise<{
        projectId: string;
        projectName: string;
        color: string | null;
        totalExpenses: number;
        totalIncome: number;
        expenseCount: number;
        budget: number | null;
        isArchived: boolean;
    }[] | {
        encryptionRestricted: boolean;
        data: never[];
    }>;
    getSavingsDetail(req: AuthenticatedRequest, kind: string, startDate?: string, endDate?: string): Promise<import("@budget/shared-types").SavingsSummaryResponse>;
}
