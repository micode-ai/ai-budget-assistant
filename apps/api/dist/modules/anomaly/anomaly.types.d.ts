import type { AnomalyAlertType } from '@budget/shared-types';
export interface CreateAlertBase {
    accountId: string;
    userId: string;
    type: AnomalyAlertType;
    dedupKey: string;
    params: Record<string, unknown>;
    expenseId?: string;
    categoryId?: string;
}
export type CreateAlertInput = CreateAlertBase & ({
    skipPush: true;
    pushTitle?: never;
    pushBody?: never;
} | {
    skipPush?: false;
    pushTitle: (lang: string) => string;
    pushBody: (lang: string) => string;
});
export interface DetectorExpense {
    id: string;
    merchant: string | null;
    description: string | null;
    amount: string | number | {
        toString(): string;
    };
    currencyCode: string;
    date: Date;
    recurringId: string | null;
    isRecurring: boolean;
    categoryId: string | null;
    importBatchId: string | null;
    source?: string | null;
}
