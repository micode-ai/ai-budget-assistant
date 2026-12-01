import type { PrismaService } from '../../database/prisma.service';
import type { TreeCategory } from '../../common/utils/category-tree';
export interface BudgetTreeCategory extends TreeCategory {
    name: string;
    color?: string | null;
}
export declare function loadExpenseCategoryTree(prisma: Pick<PrismaService, 'category'>, accountId: string): Promise<BudgetTreeCategory[]>;
