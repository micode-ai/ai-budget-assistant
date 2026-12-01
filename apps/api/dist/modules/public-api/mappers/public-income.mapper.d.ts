import type { Prisma } from '@prisma/client';
import type { PublicIncome } from '../dto/public-income.dto';
type Decimal = Prisma.Decimal;
export interface PublicIncomeRow {
    id: string;
    amount: Decimal;
    currencyCode: string;
    date: Date;
    description: string | null;
    notes: string | null;
    source: string;
    isDebt: boolean;
    isDebtRepayment: boolean;
    isSplitReceivable: boolean;
    createdAt: Date;
    updatedAt: Date;
    category: {
        id: string;
        name: string;
    } | null;
    linkedTransfer: {
        id: string;
    } | null;
    createdByOAuthClient: {
        clientId: string;
        name: string;
    } | null;
    incomeTags: Array<{
        tag: {
            id: string;
            name: string;
        };
    }>;
    projectIncomes: Array<{
        project: {
            id: string;
            name: string;
        };
    }>;
}
export interface ToPublicIncomeOptions {
    encryptionTier: number;
}
export declare function toPublicIncome(row: PublicIncomeRow, opts: ToPublicIncomeOptions): PublicIncome;
export {};
