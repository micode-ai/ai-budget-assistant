import type { Response } from 'express';
import { AuthenticatedRequest } from '../../common/types';
import { ChildrenService } from './children.service';
import { ChildStatementService } from './child-statement.service';
import { ChildStatementDto, ChildSuggestionsDto, CreateChildDto, MoveChildDto, SetChildCategoriesDto, SetExpenseChildrenDto, SetItemChildDto, UpdateChildDto } from './dto';
export declare class ChildrenController {
    private readonly childrenService;
    private readonly statementService;
    constructor(childrenService: ChildrenService, statementService: ChildStatementService);
    findAll(req: AuthenticatedRequest, includeArchived?: string): Promise<import("./children.service").ChildResponse[]>;
    create(req: AuthenticatedRequest, dto: CreateChildDto): Promise<import("./children.service").ChildResponse>;
    suggestions(req: AuthenticatedRequest, dto: ChildSuggestionsDto): Promise<import("@budget/shared-types").ChildSuggestionsResponse>;
    statement(req: AuthenticatedRequest, id: string, dto: ChildStatementDto, res: Response): Promise<void>;
    getCategories(req: AuthenticatedRequest, id: string): Promise<{
        categoryIds: string[];
        matchIds: string[];
    }>;
    setCategories(req: AuthenticatedRequest, id: string, dto: SetChildCategoriesDto): Promise<{
        categoryIds: string[];
        matchIds: string[];
    } & import("./child-category-rules.util").ApplyResult>;
    move(req: AuthenticatedRequest, id: string, dto: MoveChildDto): Promise<import("./children.service").ChildResponse>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: true;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateChildDto): Promise<import("./children.service").ChildResponse>;
}
export declare class ExpenseChildrenController {
    private readonly childrenService;
    constructor(childrenService: ChildrenService);
    setExpenseChildren(req: AuthenticatedRequest, id: string, dto: SetExpenseChildrenDto): Promise<import("@budget/shared-types").ExpenseChildLink[]>;
    setItemChild(req: AuthenticatedRequest, expenseId: string, itemId: string, dto: SetItemChildDto): Promise<void>;
}
