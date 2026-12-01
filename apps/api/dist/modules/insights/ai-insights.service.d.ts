import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
export declare class AiInsightsService {
    private readonly configService;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, subscriptionsService: UsageTrackingService);
    private getEncryptionTier;
    private static readonly LANGUAGE_NAMES;
    getAIInsights(accountId: string, language?: string, userId?: string): Promise<{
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
    private generateInsights;
    private mapInsightToResponse;
}
