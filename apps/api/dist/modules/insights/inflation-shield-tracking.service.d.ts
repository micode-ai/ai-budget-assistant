import { PrismaService } from '../../database/prisma.service';
export interface RecordableRecommendation {
    canonicalName: string;
    currentPrice: number;
    projectedPrice: number;
    quantity: number;
    projectedSaving: number;
}
export declare class InflationShieldTrackingService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private periodMonth;
    recordRecommendations(accountId: string, items: RecordableRecommendation[], baseCurrency: string, now?: Date): Promise<void>;
    reconcilePurchase(accountId: string, expenseId: string): Promise<void>;
    getActedRecommendations(accountId: string): Promise<Array<{
        realizedSaving: number;
        currencyCode: string;
    }>>;
}
