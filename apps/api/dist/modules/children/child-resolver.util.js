"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveChildPk = resolveChildPk;
exports.resolveChildIdForWrite = resolveChildIdForWrite;
async function resolveChildPk(client, accountId, idOrClientId) {
    const row = await client.child.findFirst({
        where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
        select: { id: true },
    });
    return row?.id ?? null;
}
async function resolveChildIdForWrite(client, accountId, value) {
    if (value === undefined)
        return undefined;
    if (value === null || value === '')
        return null;
    return (await resolveChildPk(client, accountId, value)) ?? undefined;
}
//# sourceMappingURL=child-resolver.util.js.map