import { PrismaService } from '../../database/prisma.service';
import { CsvGenerator } from './generators/csv-generator';
import { PdfGenerator } from './generators/pdf-generator';
import { ExcelGenerator } from './generators/excel-generator';
import { GenerateReportDto } from './dto';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import type { Response } from 'express';
export declare class ReportsService {
    private readonly prisma;
    private readonly csvGenerator;
    private readonly pdfGenerator;
    private readonly excelGenerator;
    private readonly exchangeRateService;
    private readonly logger;
    constructor(prisma: PrismaService, csvGenerator: CsvGenerator, pdfGenerator: PdfGenerator, excelGenerator: ExcelGenerator, exchangeRateService: ExchangeRateService);
    generateReport(accountId: string, userId: string, dto: GenerateReportDto, baseCurrency?: string): Promise<{
        reportId: string;
        status: string;
        downloadUrl: string;
        fileName: string;
        fileSize: number;
    }>;
    listReports(accountId: string, userId: string): Promise<{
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
    downloadReport(accountId: string, userId: string, reportId: string, res: Response): Promise<void>;
    deleteReport(accountId: string, userId: string, reportId: string): Promise<{
        success: boolean;
    }>;
    getPreferences(userId: string): Promise<{
        weeklyEmailEnabled: boolean;
        weeklyEmailDay: number;
        monthlyDigestEnabled: boolean;
    }>;
    updatePreferences(userId: string, dto: any): Promise<{
        weeklyEmailEnabled: boolean;
        weeklyEmailDay: number;
        monthlyDigestEnabled: boolean;
    }>;
}
