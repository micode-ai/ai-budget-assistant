import { PrismaService } from '../../database/prisma.service';
export type RevisionEntityType = 'expense' | 'income';
export declare const MAX_REVISIONS_PER_ENTITY = 20;
export declare class TransactionRevisionsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    record(tx: any, p: {
        accountId: string;
        userId: string | undefined;
        entityType: RevisionEntityType;
        entityId: string;
        before: Record<string, unknown>;
        after: Record<string, unknown> | null | undefined;
    }): Promise<void>;
    list(accountId: string, entityType: RevisionEntityType, entityId: string): Promise<{
        id: string;
        userId: string | null;
        userName: string | null;
        createdAt: Date;
        changes: Record<string, {
            from: unknown;
            to: unknown;
        }>;
    }[]>;
}
