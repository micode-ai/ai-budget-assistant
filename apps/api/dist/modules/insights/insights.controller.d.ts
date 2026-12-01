import type { Response } from 'express';
import { InsightsService } from './insights.service';
import { AiInsightsService } from './ai-insights.service';
import { StoryService } from './story.service';
import { FatFinderService } from './fat-finder.service';
import { SafeToSpendService } from './safe-to-spend.service';
import { CashFlowForecastService } from './cash-flow-forecast.service';
import { WrappedService } from './wrapped.service';
import { InflationShieldService } from './inflation-shield.service';
import { RealSalaryService } from './real-salary/real-salary.service';
import { RealSalaryBriefPdf } from './real-salary/real-salary-brief.pdf';
import { AuthenticatedRequest } from '../../common/types';
export declare class InsightsController {
    private readonly insightsService;
    private readonly aiInsightsService;
    private readonly storyService;
    private readonly fatFinderService;
    private readonly safeToSpendService;
    private readonly wrappedService;
    private readonly inflationShieldService;
    private readonly realSalaryService;
    private readonly realSalaryBriefPdf;
    private readonly cashFlowForecastService;
    constructor(insightsService: InsightsService, aiInsightsService: AiInsightsService, storyService: StoryService, fatFinderService: FatFinderService, safeToSpendService: SafeToSpendService, wrappedService: WrappedService, inflationShieldService: InflationShieldService, realSalaryService: RealSalaryService, realSalaryBriefPdf: RealSalaryBriefPdf, cashFlowForecastService: CashFlowForecastService);
    getInsights(req: AuthenticatedRequest): Promise<{
        encryptionRestricted: boolean;
        anomalies: never[];
        predictions: never[];
    } | {
        anomalies: {
            categoryId: string;
            categoryName: string;
            currentAmount: number;
            averageAmount: number;
            percentageChange: number;
            period: string;
        }[];
        predictions: {
            budgetId: string;
            budgetName: string;
            estimatedExhaustionDate?: string;
            dailyBurnRate: number;
            daysRemaining: number;
            projectedTotal: number;
            currencyCode: string;
        }[];
        encryptionRestricted?: undefined;
    }>;
    getSafeToSpend(req: AuthenticatedRequest): Promise<import("@budget/shared-types").SafeToSpendResponse>;
    getCashFlowForecast(req: AuthenticatedRequest): Promise<import("@budget/shared-types").CashFlowForecastResponse>;
    getWrapped(req: AuthenticatedRequest, year?: string, month?: string): Promise<import("@budget/shared-types").WrappedResponse>;
    getInflationShield(req: AuthenticatedRequest): Promise<import("@budget/shared-types").InflationShieldResponse>;
    getAICharts(req: AuthenticatedRequest, language?: string): Promise<{
        encryptionRestricted: boolean;
        insights: never[];
        generatedAt: string;
        periodStart: string;
        periodEnd: string;
    } | {
        insights: {
            id: any;
            insightType: any;
            title: any;
            description: any;
            severity: any;
            chartConfig: any;
            actionSuggestion: any;
            generatedAt: any;
        }[];
        generatedAt: string;
        periodStart: string;
        periodEnd: string;
        encryptionRestricted?: undefined;
    }>;
    getSpendingStory(req: AuthenticatedRequest, body: {
        period: 'week' | 'month';
        forceRegenerate?: boolean;
        language?: string;
        month?: number;
        year?: number;
    }): Promise<import("./story.service").SpendingStoryResult>;
    getFatFinderReport(req: AuthenticatedRequest, body: {
        forceRegenerate?: boolean;
        language?: string;
        month?: number;
        year?: number;
    }): Promise<import("./fat-finder.service").FatFinderReportResult>;
    getRealSalary(req: AuthenticatedRequest): Promise<import("@budget/shared-types").RealSalaryResponse>;
    getRealSalaryProfile(req: AuthenticatedRequest): Promise<import("@budget/shared-types").RealSalaryProfileResponse>;
    saveRealSalaryProfile(req: AuthenticatedRequest, body: unknown): Promise<import("@budget/shared-types").SalaryProfileDto>;
    getRealSalaryCategories(req: AuthenticatedRequest): Promise<import("@budget/shared-types").RealSalaryCategoryRow[]>;
    getRealSalaryBrief(req: AuthenticatedRequest, lang: string | undefined, res: Response): Promise<void>;
}
