"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processBudgetChange = processBudgetChange;
async function processBudgetChange(ctx, accountId, _userId, change) {
    ctx.logger.error(`Received unsupported 'budget' sync change for account ${accountId} (entityId=${change.entityId}) — budgets are not synced via the generic sync queue`);
    return {
        entityId: change.entityId,
        status: 'error',
        error: 'Budgets are not supported by the sync queue — use the /budgets REST endpoints instead',
    };
}
//# sourceMappingURL=budget.handler.js.map