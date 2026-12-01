import { ValidationArguments, ValidatorConstraintInterface } from 'class-validator';
export declare const EX: {
    readonly expenseId: "3f2b8c1e-7d4a-4f6b-9c2e-1a5d8e9f0b37";
    readonly categoryId: "8a6e0f52-1c3b-4d7e-a9f8-2b4c6d8e0f13";
    readonly tagId: "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f";
    readonly projectId: "5e4d3c2b-1a09-4f8e-b7d6-c5b4a3928170";
    readonly itemId: "9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
    readonly userId: "2d4f6a8c-0e1b-4c3d-9e5f-7a9b1c3d5e7f";
    readonly accountId: "7c9e1a3b-5d7f-4b2c-8e4a-6f8b0d2c4e6a";
    readonly clientId: "aba_ci_q7Lx2Vb9TmR4kWc8Zp1sYg";
    readonly cursor: "eyJ1IjoiMjAyNi0xMC0zMVQxMjozNDo1Ni43ODlaIiwiaSI6IjNmMmI4YzFlIn0";
};
export declare function isDateOnly(value: unknown): value is string;
export declare class IsDateOnlyConstraint implements ValidatorConstraintInterface {
    validate(value: unknown): boolean;
    defaultMessage(args?: ValidationArguments): string;
}
export declare const PUBLIC_EXPENSES_DEFAULT_LIMIT = 50;
export declare const PUBLIC_EXPENSES_MAX_LIMIT = 200;
export declare class ListPublicCategoriesQueryDto {
    type?: 'expense' | 'income';
}
export declare class ListPublicExpensesQueryDto {
    date_from?: string;
    date_to?: string;
    category_id?: string;
    merchant?: string;
    project_id?: string;
    search?: string;
    limit?: number;
    cursor?: string;
}
export declare const PUBLIC_CHANGES_DEFAULT_LIMIT = 200;
export declare const PUBLIC_CHANGES_MAX_LIMIT = 200;
export declare class ListPublicExpenseChangesQueryDto {
    limit?: number;
    cursor?: string;
}
export declare const MONEY: RegExp;
export declare const CURRENCY: RegExp;
export declare const PUBLIC_DESCRIPTION_MAX = 500;
export declare const PUBLIC_NOTES_MAX = 2000;
export declare const PUBLIC_MERCHANT_MAX = 120;
export declare const PUBLIC_LOCATION_NAME_MAX = 200;
export declare const PUBLIC_TAGS_MAX = 50;
export declare const PUBLIC_ITEMS_MAX = 500;
export declare const RawValue: () => PropertyDecorator;
export declare class IsPositiveDecimalConstraint implements ValidatorConstraintInterface {
    validate(value: unknown): boolean;
    defaultMessage(args?: ValidationArguments): string;
}
export declare const NotNullIfPresent: () => PropertyDecorator;
export declare class PublicLocationInput {
    lat: number;
    lng: number;
    name?: string | null;
}
export declare class PublicExpenseItemInput {
    description: string;
    quantity?: string;
    unit_price?: string;
    total_price: string;
}
export declare class PublicExpenseCreateDto {
    amount: string;
    currency?: string;
    date: string;
    time?: string;
    category_id?: string;
    description?: string;
    merchant?: string;
    notes?: string;
    location?: PublicLocationInput;
    tag_ids?: string[];
    project_id?: string;
    items?: PublicExpenseItemInput[];
}
export declare class PublicExpenseUpdateDto {
    amount?: string;
    currency?: string;
    date?: string;
    time?: string | null;
    category_id?: string | null;
    description?: string | null;
    merchant?: string | null;
    notes?: string | null;
    location?: PublicLocationInput | null;
    tag_ids?: string[];
    project_id?: string | null;
}
export declare class PublicLocation {
    lat: number;
    lng: number;
    name: string | null;
}
export declare class PublicRef {
    id: string;
    name: string | null;
}
export declare class PublicCategorySplit {
    category_id: string;
    amount: string;
}
export declare class PublicExpenseItem {
    id: string;
    description: string | null;
    quantity: string;
    unit_price: string;
    total_price: string;
    line_discount: string;
    category_id: string | null;
}
export declare class PublicCreatedByApp {
    id: string;
    name: string;
}
export declare class PublicCreatedByUser {
    id: string;
    name: string;
}
export declare class PublicExpense {
    id: string;
    amount: string;
    currency: string;
    date: string;
    time: string | null;
    category_id: string | null;
    description: string | null;
    merchant: string | null;
    notes: string | null;
    location: PublicLocation | null;
    tags: PublicRef[];
    project: PublicRef | null;
    category_splits: PublicCategorySplit[];
    items?: PublicExpenseItem[];
    discount_amount: string | null;
    deposit_amount: string | null;
    is_debt: boolean;
    is_debt_repayment: boolean;
    is_split_receivable: boolean;
    is_recurring: boolean;
    source: string;
    created_by_app: PublicCreatedByApp | null;
    created_by_user: PublicCreatedByUser;
    has_receipt: boolean;
    encrypted_fields: string[];
    created_at: string;
    updated_at: string;
}
export declare class PublicExpenseList {
    data: PublicExpense[];
    next_cursor: string | null;
    has_more: boolean;
}
export declare class PublicExpenseUpsertChange {
    type: 'upsert';
    expense: PublicExpense;
}
export declare class PublicExpenseDeleteChange {
    type: 'delete';
    id: string;
    deleted_at: string;
}
export declare class PublicExpenseChanges {
    changes: Array<PublicExpenseUpsertChange | PublicExpenseDeleteChange>;
    next_cursor: string;
    has_more: boolean;
}
export declare class PublicCategory {
    id: string;
    name: string | null;
    parent_id: string | null;
    icon: string | null;
    color: string | null;
    type: string;
    encrypted_fields: string[];
}
export declare class PublicCategoryList {
    data: PublicCategory[];
}
export declare class PublicAccountUser {
    id: string;
    name: string;
    base_currency: string;
}
export declare class PublicAccount {
    id: string;
    name: string;
    type: string;
    base_currency: string;
    role: string;
    encryption: 'none' | 'text' | 'full';
    read_only: boolean;
    user: PublicAccountUser;
}
export declare class PublicConnectedAccount {
    id: string;
    name: string | null;
    type: string | null;
    base_currency: string | null;
    access: 'read' | 'read_write';
    active: boolean;
    reason: 'role' | 'encrypted' | 'archived' | null;
}
export declare class PublicConnectedAccountList {
    data: PublicConnectedAccount[];
}
