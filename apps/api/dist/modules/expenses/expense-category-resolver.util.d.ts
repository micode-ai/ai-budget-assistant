import { PrismaService } from '../../database/prisma.service';
export type CategoryKind = 'expense' | 'income';
export declare function resolveExpenseCategoryId(prisma: PrismaService, categoryId: string | undefined | null, accountId: string, kind?: CategoryKind, fallbackName?: string | null): Promise<string | null>;
export declare function resolveCategoryIdForUpdate(prisma: PrismaService, categoryId: string | undefined | null, accountId: string, kind?: CategoryKind): Promise<string | null | undefined>;
