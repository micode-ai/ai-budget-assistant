import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import type { PublicBudgetCreateDto, PublicBudgetUpdateDto } from './dto/public-budget.dto';
import { type PublicWriteContext } from './public-write.shared';
interface InternalBudgetPayload {
    name?: string;
    amount?: number;
    currencyCode?: string;
    period?: string;
    startDate?: string;
    endDate?: string;
    alertThreshold?: number;
    categories?: {
        categoryId: string;
        amount: number;
    }[];
}
export declare function toInternalBudgetCreateDto(body: PublicBudgetCreateDto, opts: {
    idempotencyKey: string;
    baseCurrency: string;
}): {
    localId: string;
    name: string;
    amount: number;
    currencyCode: string;
    period: string;
    startDate: string;
    endDate: string | undefined;
    alertThreshold: number | undefined;
    categories: {
        categoryId: string;
        amount: number;
    }[] | undefined;
};
export declare function toInternalBudgetUpdateDto(body: PublicBudgetUpdateDto): InternalBudgetPayload;
export declare class PublicBudgetWriteAdapter {
    private readonly prisma;
    private readonly budgets;
    constructor(prisma: PrismaService, budgets: BudgetsService);
    private assertAllocations;
    create(ctx: PublicWriteContext, rawKey: string | string[] | undefined, body: PublicBudgetCreateDto): Promise<{
        id: string;
        isNew: boolean;
    }>;
    update(ctx: PublicWriteContext, id: string, body: PublicBudgetUpdateDto): Promise<{
        id: string;
    }>;
    remove(ctx: PublicWriteContext, id: string): Promise<void>;
}
export {};
