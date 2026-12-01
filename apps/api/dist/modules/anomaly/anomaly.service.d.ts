import { PrismaService } from '../../database/prisma.service';
import type { PriceCheckSummary } from '@budget/shared-types';
import { AnomalyDetectorsService } from './anomaly-detectors.service';
export declare class AnomalyService {
    private readonly prisma;
    private readonly detectors;
    private readonly logger;
    constructor(prisma: PrismaService, detectors: AnomalyDetectorsService);
    checkExpense(accountId: string, userId: string, expenseId: string): Promise<void>;
    checkExpenseBatch(accountId: string, userId: string, expenseIds: string[]): Promise<void>;
    checkCategorySpikes(accountId: string, userId: string, expenseIds: string[]): Promise<void>;
    private runCategorySpikes;
    findAll(accountId: string, unreadOnly: boolean): Promise<{
        alerts: {
            type: string;
            id: string;
            createdAt: Date;
            categoryId: string | null;
            params: import("@prisma/client/runtime/library").JsonValue;
            userId: string;
            accountId: string;
            expenseId: string | null;
            readAt: Date | null;
            dismissedAt: Date | null;
        }[];
        unreadCount: number;
    }>;
    getPriceCheckSummary(accountId: string, since: Date): Promise<PriceCheckSummary>;
    markRead(accountId: string, id: string): Promise<{
        success: boolean;
        updated: number;
    }>;
    markAllRead(accountId: string): Promise<{
        success: boolean;
        updated: number;
    }>;
    markNormal(accountId: string, userId: string, id: string): Promise<{
        success: boolean;
    }>;
    listSuppressions(accountId: string): Promise<{
        createdAt: string;
        type: string;
        id: string;
        accountId: string;
        createdByUserId: string;
        subjectKey: string;
        label: string;
    }[]>;
    removeSuppression(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
    dismiss(accountId: string, id: string): Promise<{
        success: boolean;
        updated: number;
    }>;
    dismissForExpense(accountId: string, expenseId: string): Promise<void>;
}
