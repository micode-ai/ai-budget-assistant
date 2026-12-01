import OpenAI from 'openai';
import { CacheService } from '../../../common/cache/cache.service';
import { AiExpenseToolsService } from './ai-expense-tools.service';
import { AiBudgetToolsService } from './ai-budget-tools.service';
import { AiDebtGoalToolsService } from './ai-debt-goal-tools.service';
import { AiShoppingToolsService } from './ai-shopping-tools.service';
import { AiUndoToolsService } from './ai-undo-tools.service';
import { AiHelpToolsService } from './ai-help-tools.service';
import { AiChartToolsService } from './ai-chart-tools.service';
import type { ChatActionType, ChatActionResult } from '@budget/shared-types';
export declare class AiToolsService {
    private readonly cacheService;
    private readonly aiExpenseTools;
    private readonly aiBudgetTools;
    private readonly aiDebtGoalTools;
    private readonly aiShoppingTools;
    private readonly aiUndoTools;
    private readonly aiHelpTools;
    private readonly aiChartTools;
    private readonly logger;
    constructor(cacheService: CacheService, aiExpenseTools: AiExpenseToolsService, aiBudgetTools: AiBudgetToolsService, aiDebtGoalTools: AiDebtGoalToolsService, aiShoppingTools: AiShoppingToolsService, aiUndoTools: AiUndoToolsService, aiHelpTools: AiHelpToolsService, aiChartTools: AiChartToolsService);
    getToolDefinitions(): OpenAI.Chat.Completions.ChatCompletionTool[];
    isWriteAction(actionType: string): boolean;
    buildToolCacheKey(actionType: ChatActionType, accountId: string, args: Record<string, unknown>, baseCurrency?: string): string;
    executeAction(actionType: ChatActionType, data: Record<string, unknown>, accountId: string, userId: string, baseCurrency?: string): Promise<ChatActionResult>;
    executeWithCache(actionType: ChatActionType, args: Record<string, unknown>, accountId: string, userId: string, baseCurrency?: string): Promise<ChatActionResult>;
}
