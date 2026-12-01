import { AnomalyService } from './anomaly.service';
import { AuthenticatedRequest } from '../../common/types';
import type { PriceCheckSummary } from '@budget/shared-types';
export declare class AnomalyController {
    private readonly service;
    constructor(service: AnomalyService);
    findAll(req: AuthenticatedRequest, unread?: string): Promise<{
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
    getPriceCheckSummary(req: AuthenticatedRequest): Promise<PriceCheckSummary>;
    listSuppressions(req: AuthenticatedRequest): Promise<{
        createdAt: string;
        type: string;
        id: string;
        accountId: string;
        createdByUserId: string;
        subjectKey: string;
        label: string;
    }[]>;
    removeSuppression(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    markNormal(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    markAllRead(req: AuthenticatedRequest): Promise<{
        success: boolean;
        updated: number;
    }>;
    markRead(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
        updated: number;
    }>;
    dismiss(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
        updated: number;
    }>;
}
