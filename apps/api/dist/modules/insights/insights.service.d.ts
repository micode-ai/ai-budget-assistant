import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export declare class InsightsService {
    private readonly prisma;
    private readonly budgetsService;
    private readonly exchangeRateService;
    private readonly logger;
    constructor(prisma: PrismaService, budgetsService: BudgetsService, exchangeRateService: ExchangeRateService);
    private isFullEncryption;
    getInsights(accountId: string, baseCurrency?: string): Promise<{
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
    detectSpendingAnomalies(accountId: string, baseCurrency?: string, now?: Date): Promise<{
        categoryId: string;
        categoryName: string;
        currentAmount: number;
        averageAmount: number;
        percentageChange: number;
        period: string;
    }[]>;
    getBudgetPredictions(accountId: string): Promise<{
        budgetId: string;
        budgetName: string;
        estimatedExhaustionDate?: string;
        dailyBurnRate: number;
        daysRemaining: number;
        projectedTotal: number;
        currencyCode: string;
    }[]>;
}
