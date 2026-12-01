"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processIncomeChange = processIncomeChange;
async function processIncomeChange(ctx, accountId, userId, change) {
    const { operation, payload, encryptedPayload, encryptionKeyVersion, clientVersion, entityId } = change;
    const existing = await ctx.incomesService.getByClientId(accountId, entityId);
    if (operation === 'create') {
        if (existing) {
            if (existing.syncVersion !== clientVersion) {
                return { entityId, status: 'conflict', serverVersion: existing.syncVersion, serverData: existing };
            }
            return { entityId, status: 'success', serverId: existing.id, serverVersion: existing.syncVersion };
        }
        const created = await ctx.incomesService.create(accountId, userId, {
            ...payload,
            localId: entityId,
            encryptedPayload,
            encryptionKeyVersion,
        });
        if (!created) {
            return { entityId, status: 'error', error: 'Failed to create income' };
        }
        return { entityId, status: 'success', serverId: created.id, serverVersion: created.syncVersion };
    }
    if (!existing) {
        return { entityId, status: 'error', error: 'Entity not found' };
    }
    if (existing.syncVersion !== clientVersion) {
        return { entityId, status: 'conflict', serverVersion: existing.syncVersion, serverData: existing };
    }
    if (operation === 'update') {
        const updated = await ctx.incomesService.update(accountId, existing.id, {
            ...payload,
            encryptedPayload,
            encryptionKeyVersion,
        }, userId);
        return { entityId, status: 'success', serverVersion: updated?.syncVersion ?? existing.syncVersion + 1 };
    }
    if (operation === 'delete') {
        await ctx.incomesService.remove(accountId, existing.id);
        return { entityId, status: 'success' };
    }
    return { entityId, status: 'error', error: 'Invalid operation' };
}
//# sourceMappingURL=income.handler.js.map