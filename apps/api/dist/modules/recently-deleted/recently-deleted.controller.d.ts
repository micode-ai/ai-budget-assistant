import { AuthenticatedRequest } from '../../common/types';
import { RecentlyDeletedService } from './recently-deleted.service';
import { RestoreDeletedDto } from './dto';
export declare class RecentlyDeletedController {
    private readonly service;
    constructor(service: RecentlyDeletedService);
    list(req: AuthenticatedRequest, limit?: string): Promise<{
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
    restore(req: AuthenticatedRequest, dto: RestoreDeletedDto): Promise<import("./recently-deleted.service").RestoreResult>;
}
