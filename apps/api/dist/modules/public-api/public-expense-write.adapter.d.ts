import { PrismaService } from '../../database/prisma.service';
import { BudgetAlertService } from '../budgets/budget-alert.service';
import type { CreateExpenseDto, UpdateExpenseDto } from '../expenses/dto';
import { ExpensesService } from '../expenses/expenses.service';
import { SharedActivityService } from '../notifications/shared-activity.service';
import type { PublicExpenseCreateDto, PublicExpenseUpdateDto } from './dto/public-expense.dto';
import { assertReferencesBelongToAccount, parseIdempotencyKey, type PublicWriteContext } from './public-write.shared';
export { assertReferencesBelongToAccount, parseIdempotencyKey, type PublicWriteContext };
export declare function toInternalCreateDto(body: PublicExpenseCreateDto, opts: {
    idempotencyKey: string;
    baseCurrency: string;
}): CreateExpenseDto;
export declare function toInternalUpdateDto(body: PublicExpenseUpdateDto): UpdateExpenseDto;
export declare function assertNotMirrorOwned(source: string, body: PublicExpenseUpdateDto): void;
export declare class PublicExpenseWriteAdapter {
    private readonly prisma;
    private readonly expenses;
    private readonly budgetAlerts;
    private readonly sharedActivity;
    private readonly logger;
    constructor(prisma: PrismaService, expenses: ExpensesService, budgetAlerts: BudgetAlertService, sharedActivity: SharedActivityService);
    create(ctx: PublicWriteContext, rawKey: string | string[] | undefined, body: PublicExpenseCreateDto): Promise<{
        id: string;
        isNew: boolean;
    }>;
    update(ctx: PublicWriteContext, id: string, body: PublicExpenseUpdateDto): Promise<{
        id: string;
    }>;
    remove(ctx: PublicWriteContext, id: string): Promise<void>;
}
