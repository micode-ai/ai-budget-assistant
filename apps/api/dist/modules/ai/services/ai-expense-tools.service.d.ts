import { ExpensesService } from '../../expenses/expenses.service';
import { IncomesService } from '../../incomes/incomes.service';
import { CategoriesService } from '../../categories/categories.service';
import { AnalyticsService } from '../../analytics/analytics.service';
import { ExchangeRateService } from '../../currency-exchange/exchange-rate.service';
import type { ChatActionResult } from '@budget/shared-types';
export declare class AiExpenseToolsService {
    private readonly expensesService;
    private readonly incomesService;
    private readonly categoriesService;
    private readonly analyticsService;
    private readonly exchangeRateService;
    private readonly logger;
    constructor(expensesService: ExpensesService, incomesService: IncomesService, categoriesService: CategoriesService, analyticsService: AnalyticsService, exchangeRateService: ExchangeRateService);
    private getRatesSafe;
    executeCreateExpense(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeCreateIncome(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeGetExpenses(data: Record<string, unknown>, accountId: string, baseCurrency?: string): Promise<ChatActionResult>;
    executeGetCategoryBreakdown(data: Record<string, unknown>, accountId: string, baseCurrency?: string): Promise<ChatActionResult>;
    executeGetDepositTotal(data: Record<string, unknown>, accountId: string, baseCurrency?: string): Promise<ChatActionResult>;
    executeGetDiscountTotal(data: Record<string, unknown>, accountId: string, baseCurrency?: string): Promise<ChatActionResult>;
}
