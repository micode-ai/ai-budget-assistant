"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GRANTING_ROLES = void 0;
exports.grantAccountStatus = grantAccountStatus;
exports.grantAccountAccess = grantAccountAccess;
exports.loadGrantAccountStates = loadGrantAccountStates;
exports.dropAccountFromGrants = dropAccountFromGrants;
exports.GRANTING_ROLES = new Set(['owner', 'editor']);
function grantAccountStatus(s) {
    if (s.role === null || !exports.GRANTING_ROLES.has(s.role))
        return { active: false, reason: 'role' };
    if (s.encryptionTier >= 2)
        return { active: false, reason: 'encrypted' };
    if (s.tripStatus === 'archived')
        return { active: true, reason: 'archived' };
    return { active: true, reason: null };
}
function grantAccountAccess(s, scopes) {
    const { active, reason } = grantAccountStatus(s);
    return active && reason === null && s.encryptionTier === 0 && scopes.includes('expenses:write')
        ? 'read_write'
        : 'read';
}
async function loadGrantAccountStates(db, grantId, grantorId) {
    const rows = await db.oAuthGrantAccount.findMany({
        where: { grantId, account: { isActive: true } },
        orderBy: [{ createdAt: 'asc' }, { accountId: 'asc' }],
        select: {
            account: {
                select: { id: true, name: true, type: true, currencyCode: true, encryptionTier: true, tripStatus: true },
            },
        },
    });
    const memberships = await db.accountMember.findMany({
        where: { userId: grantorId, accountId: { in: rows.map((r) => r.account.id) } },
        select: { accountId: true, role: true },
    });
    const roleOf = new Map(memberships.map((m) => [m.accountId, m.role]));
    return rows.map((r) => ({ ...r.account, role: roleOf.get(r.account.id) ?? null }));
}
async function dropAccountFromGrants(tx, accountId) {
    const joins = await tx.oAuthGrantAccount.findMany({ where: { accountId }, select: { grantId: true } });
    if (joins.length === 0)
        return;
    await tx.oAuthGrantAccount.deleteMany({ where: { accountId } });
    const emptied = await tx.oAuthGrant.findMany({
        where: { id: { in: joins.map((j) => j.grantId) }, revokedAt: null, accounts: { none: {} } },
        select: { id: true },
    });
    if (emptied.length === 0)
        return;
    const ids = emptied.map((g) => g.id);
    await tx.oAuthToken.deleteMany({ where: { grantId: { in: ids } } });
    await tx.oAuthGrant.updateMany({
        where: { id: { in: ids }, revokedAt: null },
        data: { revokedAt: new Date(), revokedBy: 'user' },
    });
}
//# sourceMappingURL=oauth-grant-accounts.util.js.map