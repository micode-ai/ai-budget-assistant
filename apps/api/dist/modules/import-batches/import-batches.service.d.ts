import { PrismaService } from '../../database/prisma.service';
import type { ImportBatchListResponse, RollbackImportBatchResponse } from '@budget/shared-types';
export declare class ImportBatchesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(accountId: string): Promise<ImportBatchListResponse>;
    rollback(accountId: string, batchId: string): Promise<RollbackImportBatchResponse>;
    createBatch(tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0], data: {
        accountId: string;
        userId: string;
        source: string;
    }): Promise<string>;
    finalizeBatch(tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0], batchId: string, rowCount: number): Promise<void>;
}
