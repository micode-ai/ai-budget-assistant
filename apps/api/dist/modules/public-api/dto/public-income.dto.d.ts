import { ValidationArguments, ValidatorConstraintInterface } from 'class-validator';
import { PublicCreatedByApp, PublicRef } from './public-expense.dto';
export declare const EX_INCOME_ID = "6b1f4a7c-2e9d-4c3a-8f5b-0d7e9a1c3b25";
export declare class IsNotBeforeFromConstraint implements ValidatorConstraintInterface {
    validate(value: unknown, args?: ValidationArguments): boolean;
    defaultMessage(): string;
}
export declare class ListPublicIncomesQueryDto {
    date_from?: string;
    date_to?: string;
    category_id?: string;
    project_id?: string;
    search?: string;
    limit?: number;
    cursor?: string;
}
export declare class ListPublicIncomeChangesQueryDto {
    limit?: number;
    cursor?: string;
}
export declare class PublicIncomeCreateDto {
    amount: string;
    currency?: string;
    date: string;
    category_id?: string;
    description?: string;
    notes?: string;
    tag_ids?: string[];
    project_id?: string;
}
export declare class PublicIncomeUpdateDto {
    amount?: string;
    currency?: string;
    date?: string;
    category_id?: string | null;
    description?: string | null;
    notes?: string | null;
    tag_ids?: string[];
    project_id?: string | null;
}
export declare class PublicIncome {
    id: string;
    amount: string;
    currency: string;
    date: string;
    description: string | null;
    notes: string | null;
    category: PublicRef | null;
    tags: PublicRef[];
    project: PublicRef | null;
    source: string;
    is_debt: boolean;
    is_debt_repayment: boolean;
    is_split_receivable: boolean;
    is_transfer: boolean;
    created_by_app: PublicCreatedByApp | null;
    encrypted_fields: string[];
    created_at: string;
    updated_at: string;
}
export declare class PublicIncomeList {
    data: PublicIncome[];
    next_cursor: string | null;
    has_more: boolean;
}
export declare class PublicIncomeUpsertChange {
    type: 'upsert';
    income: PublicIncome;
}
export declare class PublicIncomeDeleteChange {
    type: 'delete';
    id: string;
    deleted_at: string;
}
export declare class PublicIncomeChanges {
    changes: Array<PublicIncomeUpsertChange | PublicIncomeDeleteChange>;
    next_cursor: string;
    has_more: boolean;
}
