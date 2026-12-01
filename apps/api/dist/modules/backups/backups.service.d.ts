import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RestoreBackupDto } from './dto';
export declare class BackupsService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    exportBackup(accountId: string, userId: string): Promise<{
        jsonStr: string;
        fileName: string;
    }>;
    restoreBackup(accountId: string, userId: string, dto: RestoreBackupDto): Promise<{
        restoredCounts: Record<string, number>;
        skippedCounts: Record<string, number>;
        errors: string[];
    }>;
    getHistory(accountId: string, userId: string): Promise<{
        createdAt: string;
        id: string;
        encrypted: boolean;
        version: number;
        fileSize: number;
        entityCounts: Prisma.JsonValue;
    }[]>;
    private restoreCategories;
    private restoreTags;
    private restoreChildren;
    private restoreProjects;
    private restoreBudgets;
    private restoreWalletBalances;
    private restoreExpenses;
    private restoreExpenseChildren;
    private freeExternalRef;
    private restoreIncomes;
    private restoreCurrencyExchanges;
}
