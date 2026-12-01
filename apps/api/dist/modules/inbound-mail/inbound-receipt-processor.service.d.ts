import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { OcrService } from '../ai/services/ocr.service';
import { ReceiptDuplicateService } from '../expenses/receipt-duplicate.service';
export declare const INBOUND_OCR_COST_UNITS = 2;
export interface ProcessOptions {
    prepaid?: boolean;
}
export declare class InboundReceiptProcessorService {
    private readonly prisma;
    private readonly cache;
    private readonly config;
    private readonly notifications;
    private readonly subscriptions;
    private readonly ocr;
    private readonly duplicates;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, config: ConfigService, notifications: NotificationsService, subscriptions: UsageTrackingService, ocr: OcrService, duplicates: ReceiptDuplicateService);
    process(id: string, options?: ProcessOptions): Promise<void>;
    private extract;
    private isDuplicate;
    private finish;
    private refundSafely;
    private pushPendingThrottled;
    private pushSafely;
}
