import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export interface SpendingStoryResult {
    story: {
        id: string;
        accountId: string;
        periodLabel: string;
        periodStart: string;
        periodEnd: string;
        blocks: any[];
        summary: string;
        generatedAt: string;
    };
    isStale: boolean;
    encryptionRestricted?: boolean;
    fxConverted?: boolean;
    fxApproximate?: boolean;
}
export declare class StoryService {
    private readonly configService;
    private readonly prisma;
    private readonly budgetsService;
    private readonly subscriptionsService;
    private readonly exchangeRateService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, budgetsService: BudgetsService, subscriptionsService: UsageTrackingService, exchangeRateService: ExchangeRateService);
    private getEncryptionTier;
    getSpendingStory(accountId: string, period: 'week' | 'month', forceRegenerate?: boolean, language?: string, userId?: string, month?: number, year?: number, baseCurrency?: string, anchorDay?: number | null): Promise<SpendingStoryResult>;
    private computePeriod;
    private static readonly LANGUAGE_NAMES;
    private generateStory;
}
