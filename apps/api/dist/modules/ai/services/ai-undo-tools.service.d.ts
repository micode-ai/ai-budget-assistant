import { ExpensesService } from '../../expenses/expenses.service';
import { IncomesService } from '../../incomes/incomes.service';
import { GoalPlannerService } from './goal-planner.service';
import type { ChatActionResult } from '@budget/shared-types';
export declare class AiUndoToolsService {
    private readonly expensesService;
    private readonly incomesService;
    private readonly goalPlannerService;
    constructor(expensesService: ExpensesService, incomesService: IncomesService, goalPlannerService: GoalPlannerService);
    private resolveUndoEntity;
    private revertEntityCreate;
    private revertGoalBalance;
    executeUndoLastAction(data: Record<string, unknown>, accountId: string): Promise<ChatActionResult>;
}
