import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { DrillDownLevel, ChartConfig, SavingsSummaryResponse } from '@budget/shared-types';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export declare function computeVsAverageFromTotals(currentTotal: number, monthlyTotals: number[]): number;
export declare class AnalyticsService {
    private readonly prisma;
    private readonly cache;
    private readonly exchangeRateService?;
    constructor(prisma: PrismaService, cache: CacheService, exchangeRateService?: ExchangeRateService | undefined);
    private getMonthlyTotal;
    private computeVsAverage;
    private isFullEncryption;
    private encryptionRestrictedSummary;
    getSummary(accountId: string, startDate: Date, endDate: Date): Promise<{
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
    getItemBreakdown(accountId: string, startDate: Date, endDate: Date): Promise<{
        description: string;
        totalSpent: number;
        count: number;
        avgPrice: number;
    }[] | {
        encryptionRestricted: boolean;
        data: never[];
    }>;
    getTrends(accountId: string, startDate: Date, endDate: Date): Promise<{
        date: string;
        amount: number;
    }[] | {
        encryptionRestricted: boolean;
        data: never[];
    }>;
    getDrillDown(accountId: string, level: DrillDownLevel, startDate: Date, endDate: Date, parentId?: string, currencyCode?: string, locale?: string, timezone?: string): Promise<{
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
        chart: ChartConfig;
        breadcrumb: {
            level: DrillDownLevel;
            label: string;
        }[];
        encryptionRestricted?: undefined;
        transactions?: undefined;
    } | {
        chart: ChartConfig;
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
    getTagBreakdown(accountId: string, startDate: Date, endDate: Date): Promise<{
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
    getDepositRows(accountId: string, startDate: Date, endDate: Date): Promise<{
        encryptionRestricted: true;
        rows: never[];
        truncated: boolean;
    } | {
        rows: {
            id: string;
            currencyCode: string;
            description: string | null;
            merchant: string | null;
            date: Date;
            depositAmount: import("@prisma/client/runtime/library").Decimal | null;
        }[];
        truncated: boolean;
        encryptionRestricted?: undefined;
    }>;
    getDepositSummary(accountId: string, baseCurrency: string, startDate: Date, endDate: Date): Promise<SavingsSummaryResponse>;
    getDiscountRows(accountId: string, startDate: Date, endDate: Date): Promise<{
        encryptionRestricted: true;
        rows: never[];
        truncated: boolean;
    } | {
        rows: {
            id: string;
            currencyCode: string;
            description: string | null;
            merchant: string | null;
            date: Date;
            discountAmount: import("@prisma/client/runtime/library").Decimal | null;
        }[];
        truncated: boolean;
        encryptionRestricted?: undefined;
    }>;
    getDiscountSummary(accountId: string, baseCurrency: string, startDate: Date, endDate: Date): Promise<SavingsSummaryResponse>;
    getProjectBreakdown(accountId: string): Promise<{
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
}
