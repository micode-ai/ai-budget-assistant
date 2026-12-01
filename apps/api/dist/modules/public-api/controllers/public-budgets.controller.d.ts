import type { Response } from 'express';
import { PrismaService } from '../../../database/prisma.service';
import { BudgetsService } from '../../budgets/budgets.service';
import { PublicBudget, PublicBudgetCreateDto, PublicBudgetList, PublicBudgetUpdateDto } from '../dto/public-budget.dto';
import { PublicBudgetWriteAdapter } from '../public-budget-write.adapter';
import type { PublicApiRequest } from '../public-api.types';
export declare class PublicBudgetsController {
    private readonly prisma;
    private readonly budgets;
    private readonly writer;
    constructor(prisma: PrismaService, budgets: BudgetsService, writer: PublicBudgetWriteAdapter);
    list(req: PublicApiRequest): Promise<PublicBudgetList>;
    get(req: PublicApiRequest, id: string): Promise<PublicBudget>;
    create(req: PublicApiRequest, idempotencyKey: string | undefined, body: PublicBudgetCreateDto, res: Response): Promise<void>;
    update(req: PublicApiRequest, id: string, body: PublicBudgetUpdateDto): Promise<PublicBudget>;
    remove(req: PublicApiRequest, id: string): Promise<void>;
    private detail;
}
