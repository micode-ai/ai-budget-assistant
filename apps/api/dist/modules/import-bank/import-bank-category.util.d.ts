import { PrismaService } from '../../database/prisma.service';
export declare function categoryCacheKey(name: string, type: 'expense' | 'income'): string;
export declare function resolveCategoryId(tx: any, accountId: string, suggestedName: string | undefined, cache: Map<string, string | null>, kind?: 'expense' | 'income'): Promise<string | null>;
export declare function preloadCategories(prisma: PrismaService, accountId: string, rows: Array<{
    kind: string;
    suggestedCategoryName?: string;
}>, cache: Map<string, string | null>): Promise<void>;
