import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UpsertMerchantCapDto } from './dto';
export declare const MERCHANT_CAP_THRESHOLDS: number[];
export declare const MAX_MERCHANT_CAPS_PER_ACCOUNT = 30;
export declare function merchantKey(raw: string): string;
export declare function monthPeriod(today: Date): {
    period: string;
    start: Date;
    end: Date;
};
export declare function reachedThreshold(percentUsed: number): number | null;
export declare class MerchantCapsService {
    private readonly prisma;
    private readonly notifications;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    spentAtMerchant(accountId: string, cap: {
        merchantNormalized: string;
        currencyCode: string;
    }, start: Date, end: Date): Promise<number>;
    private toResponse;
    list(accountId: string): Promise<{
        id: string;
        merchantNormalized: string;
        merchantLabel: string;
        amount: number;
        currencyCode: string;
        spent: number;
        percentUsed: number;
    }[]>;
    upsert(accountId: string, userId: string, dto: UpsertMerchantCapDto): Promise<{
        id: string;
        merchantNormalized: string;
        merchantLabel: string;
        amount: number;
        currencyCode: string;
        spent: number;
        percentUsed: number;
    }>;
    remove(accountId: string, id: string): Promise<{
        success: true;
    }>;
    checkAccount(accountId: string, currencyCode: string, today?: Date): Promise<void>;
}
