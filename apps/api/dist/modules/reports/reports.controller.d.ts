import { ReportsService } from './reports.service';
import { DigestService } from './digest.service';
import { ReportSchedulerService } from './report-scheduler.service';
import { AuthenticatedRequest } from '../../common/types';
import { GenerateReportDto, UpdateReportPreferencesDto } from './dto';
import type { Response } from 'express';
export declare class ReportsController {
    private readonly reportsService;
    private readonly digestService;
    private readonly schedulerService;
    constructor(reportsService: ReportsService, digestService: DigestService, schedulerService: ReportSchedulerService);
    generateReport(req: AuthenticatedRequest, dto: GenerateReportDto): Promise<{
        reportId: string;
        status: string;
        downloadUrl: string;
        fileName: string;
        fileSize: number;
    }>;
    listReports(req: AuthenticatedRequest): Promise<{
        reports: {
            createdAt: string;
            expiresAt: string;
            id: string;
            status: string;
            format: string;
            fileName: string;
            fileSize: number | null;
        }[];
    }>;
    getPreferences(req: AuthenticatedRequest): Promise<{
        weeklyEmailEnabled: boolean;
        weeklyEmailDay: number;
        monthlyDigestEnabled: boolean;
    }>;
    updatePreferences(req: AuthenticatedRequest, dto: UpdateReportPreferencesDto): Promise<{
        weeklyEmailEnabled: boolean;
        weeklyEmailDay: number;
        monthlyDigestEnabled: boolean;
    }>;
    getMonthlyDigest(req: AuthenticatedRequest, month: string): Promise<{
        digest: import("@prisma/client/runtime/library").JsonValue;
        generatedAt: string;
    } | {
        digest: {
            periodLabel: string;
            currencyCode: string;
            totalIncome: number;
            totalExpenses: number;
            savingsRate: number;
            topCategories: {
                categoryId: string | null;
                name: string;
                amount: number;
                percentage: number;
            }[];
            incomeChange: number;
            expenseChange: number;
        };
        generatedAt: string;
    }>;
    triggerWeeklyEmail(req: AuthenticatedRequest): Promise<{
        success: boolean;
    }>;
    deleteReport(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    downloadReport(req: AuthenticatedRequest, id: string, res: Response): Promise<void>;
}
