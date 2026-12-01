"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processExpenseChange = processExpenseChange;
async function processExpenseChange(ctx, accountId, userId, change) {
    const { operation, payload, encryptedPayload, encryptionKeyVersion, clientVersion, entityId } = change;
    const existing = await ctx.expensesService.getByClientId(accountId, entityId);
    if (operation === 'create') {
        if (existing) {
            if (existing.syncVersion !== clientVersion) {
                return {
                    entityId,
                    status: 'conflict',
                    serverVersion: existing.syncVersion,
                    serverData: existing,
                };
            }
            return {
                entityId,
                status: 'success',
                serverId: existing.id,
                serverVersion: existing.syncVersion,
            };
        }
        const { expense: created } = await ctx.expensesService.create(accountId, userId, {
            ...payload,
            localId: entityId,
            encryptedPayload,
            encryptionKeyVersion,
        });
        if (!created) {
            return { entityId, status: 'error', error: 'Failed to create expense' };
        }
        return {
            entityId,
            status: 'success',
            serverId: created.id,
            serverVersion: created.syncVersion,
        };
    }
    if (!existing) {
        return {
            entityId,
            status: 'error',
            error: 'Entity not found',
        };
    }
    if (existing.syncVersion !== clientVersion) {
        return {
            entityId,
            status: 'conflict',
            serverVersion: existing.syncVersion,
            serverData: existing,
        };
    }
    if (operation === 'update') {
        const updated = await ctx.expensesService.update(accountId, existing.id, {
            ...payload,
            encryptedPayload,
            encryptionKeyVersion,
        }, userId);
        if (!updated) {
            return { entityId, status: 'error', error: 'Failed to update expense' };
        }
        return {
            entityId,
            status: 'success',
            serverVersion: updated.syncVersion,
        };
    }
    if (operation === 'delete') {
        await ctx.expensesService.remove(accountId, existing.id);
        return {
            entityId,
            status: 'success',
        };
    }
    return {
        entityId,
        status: 'error',
        error: 'Invalid operation',
    };
}
//# sourceMappingURL=expense.handler.js.map