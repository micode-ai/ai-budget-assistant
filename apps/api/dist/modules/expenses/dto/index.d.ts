import type { ShareType, ExpenseShareDto } from '@budget/shared-types';
declare class LocationDto {
    lat: number;
    lng: number;
    name?: string;
}
export declare class CreateExpenseItemDto {
    description: string;
    canonicalName?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice: number;
    lineDiscount?: number;
    sortOrder?: number;
    categoryId?: string;
}
export declare class UpdateExpenseItemDto {
    description?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice?: number;
    lineDiscount?: number;
    sortOrder?: number;
}
export declare class SaveReceiptImageDto {
    imageBase64: string;
    mimeType?: string;
}
export declare class ReceiptImagePartDto {
    imageBase64: string;
    mimeType: string;
}
export declare class SaveReceiptPartsDto {
    parts: ReceiptImagePartDto[];
}
declare class CreateExpenseSplitDto {
    categoryId: string;
    amount: number;
    percentage: number;
    notes?: string;
}
export declare class CreateExpenseDto {
    localId: string;
    amount: number;
    discountAmount?: number;
    depositAmount?: number;
    currencyCode: string;
    description?: string;
    notes?: string;
    categoryId?: string;
    categoryName?: string;
    date: string;
    time?: string;
    location?: LocationDto;
    source: string;
    items?: CreateExpenseItemDto[];
    receiptImageBase64?: string;
    receiptMimeType?: string;
    receiptImageParts?: ReceiptImagePartDto[];
    receiptFingerprint?: string;
    scanAttestation?: string;
    mergeWithExpenseId?: string;
    tagIds?: string[];
    projectId?: string;
    merchant?: string;
    splits?: CreateExpenseSplitDto[];
    isRecurring?: boolean;
    recurringId?: string;
    recurringPeriod?: string;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
    debtContactName?: string;
    debtDueDate?: string;
    relatedDebtIncomeId?: string;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
    externalRef?: string;
    splitType?: ShareType;
    shares?: ExpenseShareDto[];
    paidByUserId?: string;
}
export declare class UpdateExpenseDto {
    amount?: number;
    discountAmount?: number;
    depositAmount?: number;
    currencyCode?: string;
    description?: string;
    notes?: string;
    categoryId?: string;
    date?: string;
    time?: string;
    location?: LocationDto | null;
    tagIds?: string[];
    projectId?: string | null;
    merchant?: string | null;
    isRecurring?: boolean;
    recurringId?: string;
    recurringPeriod?: string;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
    debtContactName?: string;
    debtDueDate?: string;
    relatedDebtIncomeId?: string;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
    splitType?: ShareType;
    shares?: ExpenseShareDto[];
    paidByUserId?: string | null;
}
export declare class ExpenseFiltersDto {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    categoryId?: string;
    search?: string;
    source?: string;
    isDebt?: boolean;
    isDebtRepayment?: boolean;
}
declare class MergeExpensesFieldChoicesDto {
    merchant?: boolean;
    notes?: boolean;
    categoryId?: boolean;
    projectId?: boolean;
    tagIds?: boolean;
    receiptImage?: boolean;
}
export declare class MergeExpensesDto {
    keepId: string;
    mergeId: string;
    fieldChoices?: MergeExpensesFieldChoicesDto;
}
export declare class MoveExpenseDto {
    targetAccountId: string;
}
export declare class BulkUpdateExpensesDto {
    ids: string[];
    categoryId?: string | null;
    tagIds?: string[];
    isDeleted?: boolean;
}
export {};
