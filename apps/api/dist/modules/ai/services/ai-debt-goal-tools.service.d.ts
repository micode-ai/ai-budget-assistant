import { DebtsService } from '../../debts/debts.service';
import { GoalPlannerService } from './goal-planner.service';
import { SafeToSpendService } from '../../insights/safe-to-spend.service';
import type { ChatActionResult } from '@budget/shared-types';
export declare class AiDebtGoalToolsService {
    private readonly debtsService;
    private readonly goalPlannerService;
    private readonly safeToSpendService;
    constructor(debtsService: DebtsService, goalPlannerService: GoalPlannerService, safeToSpendService: SafeToSpendService);
    executeGetDebtSummary(accountId: string): Promise<ChatActionResult>;
    executeRecordDebtRepayment(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeCreateDebt(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeUpdateGoalBalance(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeCheckAffordability(data: Record<string, unknown>, accountId: string, userId: string, baseCurrency?: string): Promise<ChatActionResult>;
}
