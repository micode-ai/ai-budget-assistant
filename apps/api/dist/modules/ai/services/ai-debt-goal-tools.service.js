"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiDebtGoalToolsService = void 0;
const common_1 = require("@nestjs/common");
const debts_service_1 = require("../../debts/debts.service");
const goal_planner_service_1 = require("./goal-planner.service");
const safe_to_spend_service_1 = require("../../insights/safe-to-spend.service");
let AiDebtGoalToolsService = class AiDebtGoalToolsService {
    constructor(debtsService, goalPlannerService, safeToSpendService) {
        this.debtsService = debtsService;
        this.goalPlannerService = goalPlannerService;
        this.safeToSpendService = safeToSpendService;
    }
    async executeGetDebtSummary(accountId) {
        const summary = await this.debtsService.getDebtSummary(accountId);
        const activeDebts = [
            ...summary.lent.filter(d => d.status !== 'paid'),
            ...summary.borrowed.filter(d => d.status !== 'paid'),
        ];
        return {
            actionType: 'get_debt_summary',
            success: true,
            data: {
                lent: summary.lent,
                borrowed: summary.borrowed,
                totals: summary.totals,
                activeCount: activeDebts.length,
            },
        };
    }
    async executeRecordDebtRepayment(data, accountId, userId) {
        const debtId = String(data.debtId || '');
        const amount = Number(data.amount);
        const date = data.date ? String(data.date) : undefined;
        if (!debtId || amount <= 0) {
            return { actionType: 'record_debt_repayment', success: false, errorMessage: 'Invalid debtId or amount' };
        }
        try {
            const result = await this.debtsService.recordRepayment(accountId, userId, debtId, amount, date);
            return {
                actionType: 'record_debt_repayment',
                success: true,
                data: {
                    type: result.type,
                    recordId: result.record.id,
                    amount,
                    date: date || new Date().toISOString().split('T')[0],
                    currencyCode: result.record.currencyCode,
                    contactName: result.record.debtContactName ?? undefined,
                },
            };
        }
        catch (error) {
            return {
                actionType: 'record_debt_repayment',
                success: false,
                errorMessage: error instanceof Error ? error.message : 'Failed to record repayment',
            };
        }
    }
    async executeCreateDebt(data, accountId, userId) {
        const contactName = String(data.contactName || '').trim();
        const amount = Number(data.amount);
        const currencyCode = String(data.currencyCode || 'USD');
        const direction = String(data.direction);
        const dueDate = data.dueDate ? String(data.dueDate) : undefined;
        if (!contactName || amount <= 0 || !['lent', 'borrowed'].includes(direction)) {
            return { actionType: 'create_debt', success: false, errorMessage: 'Invalid debt parameters' };
        }
        const result = await this.debtsService.createDebt(accountId, userId, {
            contactName,
            amount,
            currencyCode,
            direction,
            dueDate,
        });
        return {
            actionType: 'create_debt',
            success: true,
            data: {
                type: result.type,
                recordId: result.record.id,
                contactName,
                amount,
                currencyCode,
                direction,
            },
        };
    }
    async executeUpdateGoalBalance(data, accountId, userId) {
        const goalId = String(data.goalId || '');
        const newAmount = Number(data.newAmount);
        if (!goalId || newAmount < 0) {
            return { actionType: 'update_goal_balance', success: false, errorMessage: 'Invalid goalId or amount' };
        }
        try {
            const before = await this.goalPlannerService.getGoal(accountId, goalId);
            const updated = await this.goalPlannerService.updateGoal(accountId, goalId, { currentAmount: newAmount }, { userId, note: 'AI update' });
            let contributionId;
            if (newAmount > Number(before.currentAmount)) {
                const contributions = await this.goalPlannerService.getContributions(accountId, goalId);
                contributionId = contributions[0]?.id;
            }
            return {
                actionType: 'update_goal_balance',
                success: true,
                data: {
                    goalId: updated.id,
                    goalName: updated.name,
                    newAmount: updated.currentAmount,
                    targetAmount: updated.targetAmount,
                    status: updated.status,
                    previousAmount: Number(before.currentAmount),
                    previousStatus: before.status,
                    contributionId,
                },
            };
        }
        catch (error) {
            return {
                actionType: 'update_goal_balance',
                success: false,
                errorMessage: error instanceof Error ? error.message : 'Failed to update goal',
            };
        }
    }
    async executeCheckAffordability(data, accountId, userId, baseCurrency) {
        const amount = Number(data.amount);
        const currencyCode = data.currencyCode ? String(data.currencyCode) : (baseCurrency || 'USD');
        if (!amount || amount <= 0) {
            return { actionType: 'check_affordability', success: false, errorMessage: 'Invalid amount' };
        }
        const resolvedBase = baseCurrency || 'USD';
        try {
            const verdict = await this.safeToSpendService.checkAffordability(accountId, userId, resolvedBase, amount, currencyCode);
            return {
                actionType: 'check_affordability',
                success: true,
                data: {
                    affordable: verdict.affordable,
                    amount: verdict.amount,
                    currencyCode: verdict.currencyCode,
                    amountInBase: verdict.amountInBase,
                    safeToSpendToday: verdict.safeToSpendToday,
                    reasonCode: verdict.reasonCode,
                    goalImpact: verdict.goalImpact,
                    suggestedDate: verdict.suggestedDate,
                    baseCurrency: verdict.baseCurrency,
                },
            };
        }
        catch (error) {
            return {
                actionType: 'check_affordability',
                success: false,
                errorMessage: error instanceof Error ? error.message : 'Failed to check affordability',
            };
        }
    }
};
exports.AiDebtGoalToolsService = AiDebtGoalToolsService;
exports.AiDebtGoalToolsService = AiDebtGoalToolsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [debts_service_1.DebtsService,
        goal_planner_service_1.GoalPlannerService,
        safe_to_spend_service_1.SafeToSpendService])
], AiDebtGoalToolsService);
//# sourceMappingURL=ai-debt-goal-tools.service.js.map