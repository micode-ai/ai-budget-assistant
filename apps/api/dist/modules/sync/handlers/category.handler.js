"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processCategoryChange = processCategoryChange;
async function processCategoryChange(ctx, accountId, _userId, change) {
    ctx.logger.error(`Received unsupported 'category' sync change for account ${accountId} (entityId=${change.entityId}) — categories are not synced via the generic sync queue`);
    return {
        entityId: change.entityId,
        status: 'error',
        error: 'Categories are not supported by the sync queue — use the /categories REST endpoints instead',
    };
}
//# sourceMappingURL=category.handler.js.map