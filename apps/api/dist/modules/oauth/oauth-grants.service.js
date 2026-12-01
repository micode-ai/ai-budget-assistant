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
exports.OAuthGrantsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../database/prisma.service");
const oauth_grant_accounts_util_1 = require("./oauth-grant-accounts.util");
function isP2002(e) {
    return e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
const GRANTING_ROLE_LIST = [...oauth_grant_accounts_util_1.GRANTING_ROLES];
let OAuthGrantsService = class OAuthGrantsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async replaceActive(clientDbId, userId, accountIds, scopes) {
        if (accountIds.length === 0)
            throw new common_1.BadRequestException('a grant needs at least one account');
        const where = { clientId: clientDbId, userId, revokedAt: null };
        const existing = await this.prisma.oAuthGrant.findFirst({ where, select: { id: true } });
        if (existing)
            return this.replaceOn(existing.id, accountIds, scopes);
        try {
            const grant = await this.prisma.oAuthGrant.create({
                data: {
                    clientId: clientDbId,
                    userId,
                    scopes,
                    accounts: { create: accountIds.map((accountId) => ({ accountId })) },
                },
            });
            return { grant, isNew: true, addedAccountIds: [...accountIds] };
        }
        catch (e) {
            if (!isP2002(e))
                throw e;
            const winner = await this.prisma.oAuthGrant.findFirst({ where, select: { id: true } });
            if (!winner)
                throw e;
            return this.replaceOn(winner.id, accountIds, scopes);
        }
    }
    async revoke(grantId, by) {
        await this.prisma.$transaction([
            this.prisma.oAuthToken.deleteMany({ where: { grantId } }),
            this.prisma.oAuthGrant.updateMany({
                where: { id: grantId, revokedAt: null },
                data: { revokedAt: new Date(), revokedBy: by },
            }),
        ]);
    }
    async removeAccounts(grantId, accountIds) {
        const left = await this.prisma.$transaction(async (tx) => {
            await tx.oAuthGrantAccount.deleteMany({ where: { grantId, accountId: { in: accountIds } } });
            return tx.oAuthGrantAccount.count({ where: { grantId } });
        });
        if (left > 0)
            return { revoked: false };
        await this.revoke(grantId, 'user');
        return { revoked: true };
    }
    async listConnectedApps(userId) {
        const rows = await this.prisma.oAuthGrant.findMany({
            where: {
                revokedAt: null,
                client: { deletedAt: null },
                OR: [
                    { userId },
                    {
                        accounts: {
                            some: {
                                account: { isActive: true, members: { some: { userId, role: { in: GRANTING_ROLE_LIST } } } },
                            },
                        },
                    },
                ],
            },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                userId: true,
                scopes: true,
                createdAt: true,
                lastUsedAt: true,
                client: {
                    select: { name: true, logoUrl: true, homepageUrl: true, isVerified: true, status: true, source: true },
                },
                user: { select: { id: true, name: true } },
                accounts: {
                    where: { account: { isActive: true } },
                    orderBy: [{ createdAt: 'asc' }, { accountId: 'asc' }],
                    select: {
                        account: {
                            select: {
                                id: true,
                                name: true,
                                type: true,
                                currencyCode: true,
                                encryptionTier: true,
                                tripStatus: true,
                                members: { select: { userId: true, role: true } },
                            },
                        },
                    },
                },
            },
        });
        const out = [];
        for (const g of rows) {
            const isGrantor = g.userId === userId;
            const accounts = [];
            for (const { account } of g.accounts) {
                const callerRole = account.members.find((m) => m.userId === userId)?.role;
                if (!isGrantor && !(callerRole && oauth_grant_accounts_util_1.GRANTING_ROLES.has(callerRole)))
                    continue;
                const state = {
                    id: account.id,
                    name: account.name,
                    type: account.type,
                    currencyCode: account.currencyCode,
                    encryptionTier: account.encryptionTier,
                    tripStatus: account.tripStatus,
                    role: account.members.find((m) => m.userId === g.userId)?.role ?? null,
                };
                const { active, reason } = (0, oauth_grant_accounts_util_1.grantAccountStatus)(state);
                accounts.push({
                    id: account.id,
                    name: state.role === null ? null : account.name,
                    type: account.type,
                    active,
                    reason,
                });
            }
            if (accounts.length === 0)
                continue;
            out.push({
                grantId: g.id,
                isGrantor,
                app: {
                    name: g.client.name,
                    logoUrl: g.client.logoUrl,
                    homepageUrl: g.client.source === 'mcp_dcr' ? null : g.client.homepageUrl,
                    isVerified: g.client.isVerified,
                    status: g.client.status,
                    registeredByAssistant: g.client.source === 'mcp_dcr',
                },
                accounts,
                account: { id: accounts[0].id, name: accounts[0].name ?? '' },
                scopes: g.scopes,
                connectedBy: { id: g.user.id, name: g.user.name },
                connectedAt: g.createdAt,
                lastUsedAt: g.lastUsedAt ?? null,
            });
        }
        return out;
    }
    async disconnectAsUser(userId, grantId) {
        const grant = await this.prisma.oAuthGrant.findFirst({
            where: { id: grantId, revokedAt: null },
            select: { id: true, userId: true, accounts: { select: { accountId: true } } },
        });
        if (!grant)
            throw new common_1.NotFoundException('Connected app not found');
        if (grant.userId === userId) {
            await this.revoke(grant.id, 'user');
            return;
        }
        const mine = await this.prisma.accountMember.findMany({
            where: {
                userId,
                role: { in: GRANTING_ROLE_LIST },
                accountId: { in: grant.accounts.map((a) => a.accountId) },
            },
            select: { accountId: true },
        });
        if (mine.length === 0)
            throw new common_1.NotFoundException('Connected app not found');
        await this.removeAccounts(grant.id, mine.map((m) => m.accountId));
    }
    async removeAccountAsUser(userId, grantId, accountId) {
        const grant = await this.prisma.oAuthGrant.findFirst({
            where: { id: grantId, revokedAt: null, accounts: { some: { accountId } } },
            select: { id: true, userId: true },
        });
        if (!grant)
            throw new common_1.NotFoundException('Connected app not found');
        if (grant.userId !== userId) {
            const m = await this.prisma.accountMember.findFirst({
                where: { userId, accountId, role: { in: GRANTING_ROLE_LIST } },
                select: { accountId: true },
            });
            if (!m)
                throw new common_1.NotFoundException('Connected app not found');
        }
        await this.removeAccounts(grant.id, [accountId]);
    }
    replaceOn(grantId, accountIds, scopes) {
        return this.prisma.$transaction(async (tx) => {
            const before = await tx.oAuthGrantAccount.findMany({ where: { grantId }, select: { accountId: true } });
            const had = new Set(before.map((b) => b.accountId));
            await tx.oAuthGrantAccount.deleteMany({ where: { grantId, accountId: { notIn: accountIds } } });
            await tx.oAuthGrantAccount.createMany({
                data: accountIds.map((accountId) => ({ grantId, accountId })),
                skipDuplicates: true,
            });
            const grant = await tx.oAuthGrant.update({ where: { id: grantId }, data: { scopes } });
            return { grant, isNew: false, addedAccountIds: accountIds.filter((a) => !had.has(a)) };
        });
    }
};
exports.OAuthGrantsService = OAuthGrantsService;
exports.OAuthGrantsService = OAuthGrantsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OAuthGrantsService);
//# sourceMappingURL=oauth-grants.service.js.map