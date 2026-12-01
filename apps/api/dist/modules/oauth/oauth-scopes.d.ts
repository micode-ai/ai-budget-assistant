export declare const PUBLIC_SCOPES: readonly ["expenses:read", "expenses:write", "receipts:read", "categories:read", "incomes:read", "incomes:write", "budgets:read", "budgets:write", "analytics:read"];
export type PublicScope = (typeof PUBLIC_SCOPES)[number];
export declare class InvalidScopeError extends Error {
    constructor(message: string);
}
export declare function parseScopeParam(raw: string): PublicScope[];
