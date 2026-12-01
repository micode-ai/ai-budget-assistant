import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { InvestmentsService } from './investments.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
export declare class InvestmentInsightsService {
    private readonly configService;
    private readonly prisma;
    private readonly investmentsService;
    private readonly subscriptionsService;
    private readonly logger;
    private readonly openai;
    private static readonly LANGUAGE_NAMES;
    private static readonly INSIGHT_TYPES;
    constructor(configService: ConfigService, prisma: PrismaService, investmentsService: InvestmentsService, subscriptionsService: UsageTrackingService);
    getInvestmentInsights(accountId: string, language?: string, userId?: string): Promise<{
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
        portfolioSnapshotAt: string;
    }>;
    private generateInsights;
    private mapInsightToResponse;
}
