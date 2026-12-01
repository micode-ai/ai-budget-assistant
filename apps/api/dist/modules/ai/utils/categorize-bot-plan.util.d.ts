import type { CategorizeSuggestionsResponse } from '@budget/shared-types';
export interface BotCategorizeStep {
    categoryId: string | null;
    name: string;
    isNew: boolean;
    expenseIds: string[];
}
export declare function buildBotSteps(response: CategorizeSuggestionsResponse, categoryNamesById: Map<string, string>): BotCategorizeStep[];
