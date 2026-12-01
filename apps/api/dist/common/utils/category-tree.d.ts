export interface TreeCategory {
    id: string;
    parentId?: string | null;
    isDeleted?: boolean;
    name?: string;
}
export interface AllocationRollUp {
    spent: number;
    ownSpent: number;
    children: Array<{
        categoryId: string;
        spent: number;
    }>;
}
export declare function expandAllocatedCategoryIds(allocatedIds: Iterable<string>, categories: readonly TreeCategory[]): Set<string>;
export declare function rollUpAllocationSpend(byCategory: ReadonlyMap<string, number>, allocatedIds: Iterable<string>, categories: readonly TreeCategory[]): Map<string, AllocationRollUp>;
export declare function sortCategoriesAsTree<T extends TreeCategory>(categories: readonly T[]): Array<{
    category: T;
    depth: 0 | 1;
}>;
