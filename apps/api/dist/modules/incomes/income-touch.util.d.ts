import type { Prisma, PrismaClient } from '@prisma/client';
export declare function touchIncomes(client: Pick<PrismaClient, 'income'> | Pick<Prisma.TransactionClient, 'income'>, accountId: string, where: Omit<Prisma.IncomeWhereInput, 'accountId'>): Promise<void>;
