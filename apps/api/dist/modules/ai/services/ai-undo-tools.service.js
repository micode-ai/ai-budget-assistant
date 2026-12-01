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
exports.AiUndoToolsService = void 0;
const common_1 = require("@nestjs/common");
const expenses_service_1 = require("../../expenses/expenses.service");
const incomes_service_1 = require("../../incomes/incomes.service");
const goal_planner_service_1 = require("./goal-planner.service");
let AiUndoToolsService = class AiUndoToolsService {
    constructor(expensesService, incomesService, goalPlannerService) {
        this.expensesService = expensesService;
        this.incomesService = incomesService;
        this.goalPlannerService = goalPlannerService;
    }
    resolveUndoEntity(originalActionType, od) {
        switch (originalActionType) {
            case 'create_expense':
                return { kind: 'expense', id: String(od.id || '') };
            case 'create_income':
                return { kind: 'income', id: String(od.id || '') };
            case 'create_debt':
                return { kind: od.type === 'lent' ? 'expense' : 'income', id: String(od.recordId || '') };
            case 'record_debt_repayment':
                return { kind: od.type === 'lent' ? 'income' : 'expense', id: String(od.recordId || '') };
            default:
                return null;
        }
    }
    async revertEntityCreate(kind, id, accountId) {
        if (!id) {
            return { actionType: 'undo_last_action', success: false, errorMessage: 'Nothing to undo' };
        }
        let row;
        try {
            row = kind === 'expense'
                ? await this.expensesService.findOne(accountId, id)
                : await this.incomesService.findOne(accountId, id);
        }
        catch {
            return { actionType: 'undo_last_action', success: false, errorMessage: 'That entry no longer exists' };
        }
        if (Math.abs(row.updatedAt.getTime() - row.createdAt.getTime()) > 5000) {
            return {
                actionType: 'undo_last_action',
                success: false,
                errorMessage: 'That entry was edited since it was created — undo it manually from the Transactions tab instead',
            };
        }
        if (kind === 'expense') {
            await this.expensesService.remove(accountId, id);
        }
        else {
            await this.incomesService.remove(accountId, id);
        }
        return {
            actionType: 'undo_last_action',
            success: true,
            data: {
                undoneEntityType: kind,
                amount: Number(row.amount),
                currencyCode: row.currencyCode,
                description: row.description,
            },
        };
    }
    async revertGoalBalance(od, accountId) {
        const goalId = String(od.goalId || '');
        const previousAmount = od.previousAmount != null ? Number(od.previousAmount) : null;
        const previousStatus = od.previousStatus != null ? String(od.previousStatus) : 'active';
        const contributionId = od.contributionId ? String(od.contributionId) : undefined;
        const newAmount = od.newAmount != null ? Number(od.newAmount) : null;
        if (!goalId || previousAmount == null) {
            return { actionType: 'undo_last_action', success: false, errorMessage: 'Nothing to undo' };
        }
        try {
            const current = await this.goalPlannerService.getGoal(accountId, goalId);
            if (newAmount != null && Number(current.currentAmount) !== newAmount) {
                return {
                    actionType: 'undo_last_action',
                    success: false,
                    errorMessage: 'That goal has changed since — undo it manually from the goal screen instead',
                };
            }
            const reverted = await this.goalPlannerService.revertGoalUpdate(accountId, goalId, previousAmount, previousStatus, contributionId);
            return {
                actionType: 'undo_last_action',
                success: true,
                data: { undoneEntityType: 'goal', goalName: reverted.name, restoredAmount: previousAmount },
            };
        }
        catch (error) {
            return {
                actionType: 'undo_last_action',
                success: false,
                errorMessage: error instanceof Error ? error.message : 'Failed to undo goal update',
            };
        }
    }
    async executeUndoLastAction(data, accountId) {
        const originalActionType = String(data.originalActionType || '');
        const od = data.originalResultData || {};
        if (originalActionType === 'update_goal_balance') {
            return this.revertGoalBalance(od, accountId);
        }
        const entity = this.resolveUndoEntity(originalActionType, od);
        if (!entity) {
            return { actionType: 'undo_last_action', success: false, errorMessage: 'This action can no longer be undone' };
        }
        return this.revertEntityCreate(entity.kind, entity.id, accountId);
    }
};
exports.AiUndoToolsService = AiUndoToolsService;
exports.AiUndoToolsService = AiUndoToolsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [expenses_service_1.ExpensesService,
        incomes_service_1.IncomesService,
        goal_planner_service_1.GoalPlannerService])
], AiUndoToolsService);
//# sourceMappingURL=ai-undo-tools.service.js.map