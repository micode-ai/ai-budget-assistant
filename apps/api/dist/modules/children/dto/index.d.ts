import type { ChildStatementRequest, CreateChildRequest, SetExpenseChildrenRequest, UpdateChildRequest } from '@budget/shared-types';
export declare class CreateChildDto implements CreateChildRequest {
    name: string;
    color?: string;
    clientId?: string;
}
export declare class UpdateChildDto implements UpdateChildRequest {
    name?: string;
    color?: string;
    archived?: boolean;
}
export declare class SetExpenseChildrenDto implements SetExpenseChildrenRequest {
    childIds: string[];
    shares?: number[];
}
export declare class SetItemChildDto {
    childId: string | null;
}
export declare class ChildSuggestionsDto {
    names: string[];
}
export declare class ChildStatementDto implements Partial<ChildStatementRequest> {
    childId?: string;
    from: string;
    to: string;
    locale?: string;
    currencyCode?: string;
}
export declare class MoveChildDto {
    targetAccountId: string;
    name?: string;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
}
export declare class SetChildCategoriesDto {
    categoryIds: string[];
}
