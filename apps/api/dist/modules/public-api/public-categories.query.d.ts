import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../database/prisma.service';
export type PublicCategoryType = 'expense' | 'income';
export declare function publicCategoryWhere(accountId: string, type?: PublicCategoryType): {
    accountId: string;
    type: PublicCategoryType;
    isDeleted: false;
};
export declare const PUBLIC_CATEGORY_SELECT: {
    id: true;
    name: true;
    parentId: true;
    icon: true;
    color: true;
    type: true;
};
export declare function listPublicCategories(prisma: PrismaService, accountId: string, type?: PublicCategoryType): Prisma.PrismaPromise<{
    type: string;
    id: string;
    name: string;
    icon: string | null;
    color: string | null;
    parentId: string | null;
}[]>;
export declare function isPublicCategory(prisma: PrismaService, accountId: string, categoryId: string, type?: PublicCategoryType): Promise<boolean>;
