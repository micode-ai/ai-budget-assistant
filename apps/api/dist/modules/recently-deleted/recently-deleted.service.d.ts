import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { RestoreItemDto } from './dto';
export type RestoreBlockReason = 'not_found' | 'expired' | 'debt_deleted' | 'transfer_deleted';
export interface RestoreResult {
    restored: {
        entityType: 'expense' | 'income';
        id: string;
    }[];
    skipped: {
        entityType: 'expense' | 'income';
        id: string;
        reason: RestoreBlockReason;
    }[];
}
export declare class RecentlyDeletedService {
    private readonly prisma;
    private readonly cache;
    constructor(prisma: PrismaService, cache: CacheService);
    list(accountId: string, limit?: number): Promise<{
        data: ({
            deletedAt: Date;
            id: string;
            currencyCode: string;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string | null;
            description: string | null;
            merchant: string | null;
            date: Date;
            clientId: string;
            isDebt: boolean;
            isDebtRepayment: boolean;
            isSplitReceivable: boolean;
            encryptedPayload: string | null;
            entityType: "expense";
        } | {
            deletedAt: Date;
            id: string;
            currencyCode: string;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string | null;
            description: string | null;
            date: Date;
            clientId: string;
            isDebt: boolean;
            isDebtRepayment: boolean;
            encryptedPayload: string | null;
            entityType: "income";
        })[];
        retentionDays: number;
    }>;
    restore(accountId: string, items: RestoreItemDto[]): Promise<RestoreResult>;
    private restoreOne;
}
