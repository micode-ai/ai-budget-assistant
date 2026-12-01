import type { Prisma, PrismaClient } from '@prisma/client';
type ChildClient = Pick<PrismaClient, 'child'> | Pick<Prisma.TransactionClient, 'child'>;
export declare function resolveChildPk(client: ChildClient, accountId: string, idOrClientId: string): Promise<string | null>;
export declare function resolveChildIdForWrite(client: ChildClient, accountId: string, value: string | null | undefined): Promise<string | null | undefined>;
export {};
