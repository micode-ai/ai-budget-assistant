import type { Child as ChildRow } from '@prisma/client';
import type { Child, ChildSuggestionsResponse, ExpenseChildLink } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ChildProductRulesService } from './child-product-rules.service';
import { CreateChildDto, MoveChildDto, SetChildCategoriesDto, SetExpenseChildrenDto, UpdateChildDto } from './dto';
import { type ApplyResult } from './child-category-rules.util';
export type ChildResponse = Child & {
    encryptedPayload: string | null;
    encryptionKeyVersion: number | null;
};
export declare function equalShares(n: number): number[];
export declare class ChildrenService {
    private readonly prisma;
    private readonly productRules;
    private readonly logger;
    constructor(prisma: PrismaService, productRules: ChildProductRulesService);
    toChild(row: ChildRow): ChildResponse;
    findAll(accountId: string, includeArchived?: boolean): Promise<ChildResponse[]>;
    findOne(accountId: string, idOrClientId: string): Promise<ChildRow>;
    create(accountId: string, userId: string, dto: CreateChildDto): Promise<ChildResponse>;
    getCategories(accountId: string, id: string): Promise<{
        categoryIds: string[];
        matchIds: string[];
    }>;
    private categoryMatchIds;
    setCategories(accountId: string, id: string, dto: SetChildCategoriesDto): Promise<{
        categoryIds: string[];
        matchIds: string[];
    } & ApplyResult>;
    private attributionCount;
    move(accountId: string, userId: string, id: string, dto: MoveChildDto): Promise<ChildResponse>;
    remove(accountId: string, id: string): Promise<{
        success: true;
    }>;
    update(accountId: string, userId: string, id: string, dto: UpdateChildDto): Promise<ChildResponse>;
    private resolveExpensePk;
    private validateShares;
    setExpenseChildren(accountId: string, userId: string, expenseId: string, dto: SetExpenseChildrenDto): Promise<ExpenseChildLink[]>;
    setItemChild(accountId: string, userId: string, expenseId: string, itemId: string, childId: string | null): Promise<void>;
    suggestions(accountId: string, names: string[]): Promise<ChildSuggestionsResponse>;
}
