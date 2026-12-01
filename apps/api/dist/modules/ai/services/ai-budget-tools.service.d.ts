import { BudgetsService } from '../../budgets/budgets.service';
import { CategoriesService } from '../../categories/categories.service';
import { ExchangeRateService } from '../../currency-exchange/exchange-rate.service';
import type { ChatActionResult } from '@budget/shared-types';
export declare class AiBudgetToolsService {
    private readonly budgetsService;
    private readonly categoriesService;
    private readonly exchangeRateService;
    private readonly logger;
    constructor(budgetsService: BudgetsService, categoriesService: CategoriesService, exchangeRateService: ExchangeRateService);
    private getRatesSafe;
    executeCreateBudget(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeCreateCategory(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeGetBudgetStatus(data: Record<string, unknown>, accountId: string, baseCurrency?: string): Promise<ChatActionResult>;
}
