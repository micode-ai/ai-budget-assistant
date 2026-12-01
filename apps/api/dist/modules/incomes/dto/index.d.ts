export declare class CreateIncomeDto {
    localId: string;
    amount: number;
    currencyCode: string;
    description?: string;
    notes?: string;
    categoryId?: string;
    categoryName?: string;
    date: string;
    tagIds?: string[];
    projectId?: string;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
    debtContactName?: string;
    debtDueDate?: string;
    relatedDebtExpenseId?: string;
    source?: string;
    childBenefitChildId?: string | null;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
}
export declare class UpdateIncomeDto {
    amount?: number;
    currencyCode?: string;
    description?: string;
    notes?: string;
    categoryId?: string;
    date?: string;
    tagIds?: string[];
    projectId?: string | null;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
    debtContactName?: string;
    debtDueDate?: string;
    relatedDebtExpenseId?: string;
    childBenefitChildId?: string | null;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
}
export declare class IncomeFiltersDto {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    categoryId?: string;
    search?: string;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
}
export declare class BulkUpdateIncomesDto {
    ids: string[];
    categoryId?: string | null;
}
