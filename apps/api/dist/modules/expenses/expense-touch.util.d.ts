import type { Prisma, PrismaClient } from '@prisma/client';
export declare function touchExpenses(client: Pick<PrismaClient, 'expense'> | Pick<Prisma.TransactionClient, 'expense'>, accountId: string, where: Omit<Prisma.ExpenseWhereInput, 'accountId'>): Promise<void>;
