import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export interface FatFinderReportResult {
    report: {
        id: string;
        accountId: string;
        periodStart: string;
        periodEnd: string;
        findings: any[];
        totalPotentialSavings: number;
        currencyCode: string;
        generatedAt: string;
    };
    isStale: boolean;
    encryptionRestricted?: boolean;
    fxConverted?: boolean;
    fxApproximate?: boolean;
}
export declare class FatFinderService {
    private readonly configService;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly exchangeRateService;
    private readonly logger;
    private readonly openai;
    private static readonly LANGUAGE_NAMES;
    constructor(configService: ConfigService, prisma: PrismaService, subscriptionsService: UsageTrackingService, exchangeRateService: ExchangeRateService);
    private getEncryptionTier;
    generateReport(accountId: string, language?: string, forceRegenerate?: boolean, userId?: string, month?: number, year?: number, baseCurrency?: string, anchorDay?: number | null): Promise<FatFinderReportResult>;
    private mapReport;
}
