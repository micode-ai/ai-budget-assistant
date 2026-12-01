import type { Prisma, PrismaClient } from '@prisma/client';
type Db = PrismaClient | Prisma.TransactionClient;
export interface ApplyResult {
    attributed: number;
    released: number;
}
export declare function applyChildCategoryRules(db: Db, accountId: string): Promise<ApplyResult>;
export {};
