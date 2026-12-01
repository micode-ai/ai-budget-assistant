import { CategorizeSuggestionsService } from './categorize-suggestions.service';
import { CategoriesService } from '../../categories/categories.service';
import { ExpenseBulkService } from '../../expenses/expense-bulk.service';
import { BotCategorizeStep } from '../utils/categorize-bot-plan.util';
export interface BotCategorizePlan {
    steps: BotCategorizeStep[];
    totalCandidates: number;
    unassignedCount: number;
    limitReached: boolean;
}
export declare class CategorizeBotService {
    private readonly categorizeSuggestions;
    private readonly categoriesService;
    private readonly expenseBulk;
    constructor(categorizeSuggestions: CategorizeSuggestionsService, categoriesService: CategoriesService, expenseBulk: ExpenseBulkService);
    buildPlan(accountId: string): Promise<BotCategorizePlan>;
    applyStep(accountId: string, userId: string, step: BotCategorizeStep): Promise<{
        categoryName: string;
        count: number;
    }>;
}
