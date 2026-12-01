import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { PriceHistoryService } from '../price-history/price-history.service';
import { AnomalyAlertWriterService } from './anomaly-alert-writer.service';
import type { DetectorExpense } from './anomaly.types';
export declare class AnomalyDetectorsService {
    private readonly prisma;
    private readonly priceHistory;
    private readonly config;
    private readonly alertWriter;
    private readonly logger;
    constructor(prisma: PrismaService, priceHistory: PriceHistoryService, config: ConfigService, alertWriter: AnomalyAlertWriterService);
    private receiptCheckAlertsEnabled;
    detectPriceIncrease(accountId: string, userId: string, expense: DetectorExpense): Promise<void>;
    detectRecurringSuggestion(accountId: string, userId: string, expense: DetectorExpense): Promise<void>;
    detectCategorySpike(accountId: string, userId: string, categoryId: string | null, currencyCode: string): Promise<void>;
    detectDuplicateCharge(accountId: string, userId: string, expense: DetectorExpense): Promise<void>;
    detectPossibleMerge(accountId: string, userId: string, expense: DetectorExpense): Promise<void>;
    detectPriceOvercharge(accountId: string, userId: string, expense: DetectorExpense): Promise<void>;
}
