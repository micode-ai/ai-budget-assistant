import type { Category } from '@prisma/client';
import type { PrismaService } from '../../database/prisma.service';
export declare function normalizeCategoryName(name: string): string;
type Kind = 'expense' | 'income';
type Row = {
    id: string;
    name: string;
    systemKey?: string | null;
};
export declare function matchKeyedCategory<T extends Row>(candidateName: string, type: Kind, existing: readonly T[]): T | null;
export declare function matchExistingCategory<T extends Row>(candidateName: string, type: Kind, existing: readonly T[]): T | null;
export declare function findKeyedCategory<T extends Row & {
    type: string;
}>(candidateName: string, type: Kind, existing: readonly T[]): T | null;
export declare function createOrReuseKeyed(prisma: PrismaService, data: {
    accountId: string;
    userId?: string;
    name: string;
    type: Kind;
    icon?: string;
    color?: string;
    parentId?: string | null;
    clientId?: string;
}): Promise<Category>;
export {};
