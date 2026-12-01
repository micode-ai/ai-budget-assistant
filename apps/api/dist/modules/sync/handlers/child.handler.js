"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processChildChange = processChildChange;
const isUniqueViolation = (e) => typeof e === 'object' && e !== null && e.code === 'P2002';
function parseArchivedAt(value) {
    if (value === undefined)
        return undefined;
    if (value === null)
        return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? undefined : d;
}
async function processChildChange(ctx, accountId, _userId, change) {
    const { payload, entityId } = change;
    const encData = {
        encryptedPayload: change.encryptedPayload,
        encryptionKeyVersion: change.encryptionKeyVersion,
    };
    const plainName = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : null;
    const archivedAt = parseArchivedAt(payload.archivedAt);
    if (change.operation === 'create') {
        const clientKey = payload.clientId ?? entityId;
        if (!plainName && !change.encryptedPayload) {
            return { entityId, status: 'error', error: 'Child name is required' };
        }
        const byClient = await ctx.prisma.child.findFirst({ where: { accountId, clientId: clientKey } });
        if (byClient) {
            const revived = await ctx.prisma.child.update({
                where: { id: byClient.id },
                data: { color: payload.color, archivedAt, ...encData, isDeleted: false },
            });
            return { entityId, status: 'success', serverId: revived.id, serverVersion: revived.syncVersion };
        }
        if (plainName) {
            const byName = await ctx.prisma.child.findFirst({ where: { accountId, name: plainName } });
            if (byName) {
                const adopted = await ctx.prisma.child.update({
                    where: { id: byName.id },
                    data: {
                        color: payload.color,
                        archivedAt,
                        ...encData,
                        isDeleted: false,
                        clientId: byName.clientId == null ? clientKey : undefined,
                    },
                });
                return { entityId, status: 'success', serverId: adopted.id, serverVersion: adopted.syncVersion };
            }
        }
        try {
            const created = await ctx.prisma.child.create({
                data: {
                    accountId,
                    clientId: clientKey,
                    name: plainName ?? `enc:${clientKey}`,
                    color: payload.color,
                    archivedAt: archivedAt ?? null,
                    ...encData,
                },
            });
            return { entityId, status: 'success', serverId: created.id, serverVersion: created.syncVersion };
        }
        catch (e) {
            if (!isUniqueViolation(e))
                throw e;
            const raced = await ctx.prisma.child.findFirst({
                where: { accountId, OR: [{ clientId: clientKey }, ...(plainName ? [{ name: plainName }] : [])] },
            });
            if (!raced)
                throw e;
            return { entityId, status: 'success', serverId: raced.id, serverVersion: raced.syncVersion };
        }
    }
    const existing = await ctx.prisma.child.findFirst({
        where: { accountId, OR: [{ id: entityId }, { clientId: entityId }] },
    });
    if (change.operation === 'update') {
        if (!existing)
            return { entityId, status: 'error', error: 'Child not found' };
        try {
            const updated = await ctx.prisma.child.update({
                where: { id: existing.id },
                data: {
                    name: plainName ?? undefined,
                    color: payload.color,
                    archivedAt,
                    ...encData,
                    syncVersion: { increment: 1 },
                },
            });
            return { entityId, status: 'success', serverVersion: updated.syncVersion };
        }
        catch (e) {
            if (isUniqueViolation(e))
                return { entityId, status: 'error', error: 'Child name already exists' };
            throw e;
        }
    }
    if (change.operation === 'delete') {
        if (existing) {
            await ctx.prisma.child.updateMany({
                where: { id: existing.id, accountId },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            });
        }
        return { entityId, status: 'success' };
    }
    return { entityId, status: 'error', error: 'Unknown operation' };
}
//# sourceMappingURL=child.handler.js.map