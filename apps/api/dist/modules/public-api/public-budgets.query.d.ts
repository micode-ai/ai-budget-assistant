import type { PrismaService } from '../../database/prisma.service';
import type { BudgetsService } from '../budgets/budgets.service';
import type { PublicBudgetRow } from './mappers/public-budget.mapper';
export declare function requirePublicBudgetId(prisma: PrismaService, accountId: string, id: string): Promise<string>;
export declare function listPublicBudgets(budgets: BudgetsService, accountId: string): Promise<PublicBudgetRow[]>;
export declare function getPublicBudget(prisma: PrismaService, budgets: BudgetsService, accountId: string, id: string): Promise<PublicBudgetRow>;
