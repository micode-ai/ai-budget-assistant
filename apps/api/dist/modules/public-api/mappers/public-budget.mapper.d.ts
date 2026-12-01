import type { Prisma } from '@prisma/client';
import type { PublicBudget } from '../dto/public-budget.dto';
type Decimal = Prisma.Decimal;
export interface PublicBudgetRow {
    id: string;
    name: string;
    amount: Decimal;
    currencyCode: string;
    period: string;
    startDate: Date;
    endDate: Date | null;
    alertThreshold: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    categoryAllocations: Array<{
        categoryId: string;
        amount: Decimal;
        category: {
            name: string;
        } | null;
    }>;
    progress: {
        periodStart: Date;
        periodEnd: Date;
        spent: number;
        remaining: number;
        percentageUsed: number;
        projectedTotal: number;
    };
}
export interface ToPublicBudgetOptions {
    encryptionTier: number;
}
export declare function toPublicBudget(row: PublicBudgetRow, opts: ToPublicBudgetOptions): PublicBudget;
export {};
