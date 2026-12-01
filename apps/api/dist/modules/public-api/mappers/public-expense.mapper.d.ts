import type { Prisma } from '@prisma/client';
import type { PublicExpense } from '../dto/public-expense.dto';
type Decimal = Prisma.Decimal;
export interface PublicExpenseRow {
    id: string;
    userId: string;
    amount: Decimal;
    currencyCode: string;
    date: Date;
    time: string | null;
    categoryId: string | null;
    description: string | null;
    merchant: string | null;
    notes: string | null;
    locationLat: Decimal | null;
    locationLng: Decimal | null;
    locationName: string | null;
    discountAmount: Decimal | null;
    depositAmount: Decimal | null;
    isDebt: boolean;
    isDebtRepayment: boolean;
    isSplitReceivable: boolean;
    isRecurring: boolean;
    source: string;
    createdAt: Date;
    updatedAt: Date;
    user: {
        name: string;
    };
    createdByOAuthClient: {
        clientId: string;
        name: string;
    } | null;
    expenseTags: Array<{
        tag: {
            id: string;
            name: string;
        };
    }>;
    projectExpenses: Array<{
        project: {
            id: string;
            name: string;
        };
    }>;
    categorySplits: Array<{
        categoryId: string;
        amount: Decimal;
    }>;
    items?: Array<{
        id: string;
        description: string;
        quantity: Decimal;
        unitPrice: Decimal;
        totalPrice: Decimal;
        lineDiscount: Decimal;
        categoryId: string | null;
    }>;
    hasReceipt: boolean;
}
export declare const TIER1_ENCRYPTED_FIELDS: readonly string[];
export interface ToPublicExpenseOptions {
    encryptionTier: number;
    includeItems: boolean;
}
export declare function toPublicExpense(row: PublicExpenseRow, opts: ToPublicExpenseOptions): PublicExpense;
export {};
