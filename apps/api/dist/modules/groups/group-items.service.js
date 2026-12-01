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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var GroupItemsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupItemsService = exports.CLAIM_CHANGE_WINDOW_MS = exports.CLAIM_CHANGE_LIMIT = exports.GUEST_OPEN_RECEIPTS = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const groups_service_1 = require("./groups.service");
const group_budget_mirror_service_1 = require("./group-budget-mirror.service");
const group_items_1 = require("./group-items");
exports.GUEST_OPEN_RECEIPTS = 5;
exports.CLAIM_CHANGE_LIMIT = 10;
exports.CLAIM_CHANGE_WINDOW_MS = 60 * 60 * 1000;
const num = (v) => Number(v);
const numOrNull = (v) => (v == null ? null : Number(v));
let GroupItemsService = GroupItemsService_1 = class GroupItemsService {
    constructor(prisma, groups, cache, mirror) {
        this.prisma = prisma;
        this.groups = groups;
        this.cache = cache;
        this.mirror = mirror;
        this.logger = new common_1.Logger(GroupItemsService_1.name);
    }
    async chargeClaimChange(expenseId, memberId) {
        let hits;
        try {
            hits = await this.cache.incrementWindow(`grp:claim:${expenseId}:${memberId}`, exports.CLAIM_CHANGE_WINDOW_MS);
        }
        catch (e) {
            this.logger.warn(`claim ceiling unavailable: ${e.message}`);
            throw new common_1.HttpException({ code: 'CLAIMS_BUSY', message: 'Please try again in a moment' }, common_1.HttpStatus.SERVICE_UNAVAILABLE);
        }
        if (hits > exports.CLAIM_CHANGE_LIMIT) {
            throw new common_1.HttpException({ code: 'CLAIMS_BUSY', message: 'Too many claim changes on this receipt, try again later' }, common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
    }
    async dropRemovedClaims(db, groupId, expenses) {
        const ids = new Set();
        for (const e of expenses)
            for (const i of e.items ?? [])
                for (const c of i.claims ?? [])
                    ids.add(c.memberId);
        if (!ids.size)
            return;
        const gone = (await db.expenseGroupMember.findMany({
            where: { groupId, id: { in: [...ids] }, removedAt: { not: null } },
            select: { id: true },
        })) ?? [];
        if (!gone.length)
            return;
        const removed = new Set(gone.map((m) => m.id));
        for (const e of expenses)
            for (const i of e.items ?? [])
                i.claims = (i.claims ?? []).filter((c) => !removed.has(c.memberId));
    }
    async findItemized(db, groupId, expenseId) {
        const e = await db.groupExpense.findFirst({
            where: { id: expenseId, groupId, deletedAt: null, itemized: true },
            include: {
                items: { orderBy: { position: 'asc' }, include: { claims: true } },
                shares: true,
            },
        });
        if (!e || e.itemized !== true)
            throw new common_1.NotFoundException('Expense not found');
        await this.dropRemovedClaims(db, groupId, [e]);
        return e;
    }
    rows(e) {
        const items = (e.items ?? []).map((i) => ({
            id: i.id,
            totalPrice: num(i.totalPrice),
            lineDiscount: numOrNull(i.lineDiscount),
        }));
        const claims = (e.items ?? []).flatMap((i) => (i.claims ?? []).map((c) => ({ itemId: i.id, memberId: c.memberId, shareBp: c.shareBp ?? null })));
        return { items, claims };
    }
    billTotal(e) {
        return e.originalAmount == null ? num(e.amount) : num(e.originalAmount);
    }
    async getItems(groupId, memberId, expenseId) {
        const actor = await this.groups.resolveActor(groupId, memberId);
        const [e, group] = await Promise.all([
            this.findItemized(this.prisma, groupId, expenseId),
            this.prisma.expenseGroup.findUnique({ where: { id: groupId }, select: { currencyCode: true, ledgerVersion: true, status: true } }),
        ]);
        if (!group)
            throw new common_1.NotFoundException('Group not found');
        const { items, claims } = this.rows(e);
        const { parts } = (0, group_items_1.myLineParts)(items, claims, actor.id, this.billTotal(e), numOrNull(e.discountAmount));
        const open = (0, group_items_1.isClaimsOpen)(e);
        const manager = (0, group_items_1.canManageClaims)(actor, e);
        return {
            expenseId: e.id,
            description: e.description,
            groupCurrency: group.currencyCode,
            itemCurrency: e.originalCurrency ?? group.currencyCode,
            amount: num(e.amount),
            originalAmount: numOrNull(e.originalAmount),
            discountAmount: numOrNull(e.discountAmount),
            paidByMemberId: e.paidByMemberId,
            createdByMemberId: e.createdByMemberId,
            claimsOpenUntil: e.claimsOpenUntil ? new Date(e.claimsOpenUntil).toISOString() : null,
            claimsOpen: open && group.status === 'active',
            canManageClaims: manager,
            canClaim: group.status === 'active' && (open || manager),
            items: (e.items ?? []).map((i) => ({
                id: i.id,
                name: i.name,
                totalPrice: num(i.totalPrice),
                lineDiscount: numOrNull(i.lineDiscount),
                position: i.position,
                claims: (i.claims ?? []).map((c) => ({ memberId: c.memberId, shareBp: c.shareBp ?? null })),
                myPart: parts.get(i.id) ?? 0,
            })),
            shares: (e.shares ?? []).map((s) => ({
                memberId: s.memberId,
                shareValue: numOrNull(s.shareValue),
                shareAmount: num(s.shareAmount),
            })),
            ledgerVersion: group.ledgerVersion,
        };
    }
    async listOpenForGuest(groupId, viewerMemberId) {
        const now = new Date();
        const rows = await this.prisma.groupExpense.findMany({
            where: { groupId, deletedAt: null, itemized: true, claimsOpenUntil: { gt: now } },
            include: { items: { orderBy: { position: 'asc' }, include: { claims: true } } },
            orderBy: { createdAt: 'desc' },
            take: exports.GUEST_OPEN_RECEIPTS,
        });
        await this.dropRemovedClaims(this.prisma, groupId, rows);
        const group = await this.prisma.expenseGroup.findUnique({ where: { id: groupId }, select: { currencyCode: true } });
        return rows
            .filter((e) => e.itemized === true && !e.deletedAt && (0, group_items_1.isClaimsOpen)(e, now))
            .slice(0, exports.GUEST_OPEN_RECEIPTS)
            .map((e) => {
            const { items, claims } = this.rows(e);
            const mine = viewerMemberId
                ? (0, group_items_1.myLineParts)(items, claims, viewerMemberId, this.billTotal(e), numOrNull(e.discountAmount))
                : { parts: new Map(), total: 0 };
            return {
                id: e.id,
                description: e.description,
                amount: num(e.amount),
                itemCurrency: e.originalCurrency ?? group?.currencyCode ?? '',
                paidByMemberId: e.paidByMemberId,
                claimsOpenUntil: new Date(e.claimsOpenUntil).toISOString(),
                myTotal: mine.total,
                lines: (e.items ?? []).map((i) => {
                    const cs = (i.claims ?? []);
                    return {
                        id: i.id,
                        name: i.name,
                        price: Math.max(0, Math.round((num(i.totalPrice) - (numOrNull(i.lineDiscount) ?? 0)) * 100) / 100),
                        claimants: cs.length,
                        handSplit: cs.some((c) => c.shareBp !== null && c.shareBp !== undefined),
                        mine: !!viewerMemberId && cs.some((c) => c.memberId === viewerMemberId),
                        myPart: mine.parts.get(i.id) ?? 0,
                    };
                }),
            };
        });
    }
    async mutate(groupId, actorMemberId, expenseId, plan) {
        const actor = await this.groups.resolveActor(groupId, actorMemberId);
        await this.findItemized(this.prisma, groupId, expenseId);
        await this.chargeClaimChange(expenseId, actor.id);
        const moved = await this.prisma.$transaction(async (tx) => {
            await this.groups.lockGroup(tx, groupId, false);
            await tx.groupExpense.update({ where: { id: expenseId }, data: { updatedAt: new Date() } });
            const stillLive = await tx.expenseGroupMember.findFirst({
                where: { id: actor.id, groupId, removedAt: null },
                select: { id: true },
            });
            if (!stillLive)
                throw new common_1.NotFoundException('Member not found');
            const expense = await this.findItemized(tx, groupId, expenseId);
            const { items, claims } = this.rows(expense);
            const itemIds = new Set(items.map((i) => i.id));
            const nextClaims = plan({ expense, claims, itemIds, actor });
            const bad = (0, group_items_1.validateClaimShares)(nextClaims);
            if (bad) {
                throw new common_1.BadRequestException({ code: 'CLAIM_SHARE_INVALID', reason: bad, message: 'Line shares are invalid' });
            }
            const claimants = [...new Set(nextClaims.map((c) => c.memberId))];
            const known = new Set(claims.map((c) => c.memberId));
            const fresh = claimants.filter((id) => !known.has(id) && id !== actor.id);
            if (fresh.length) {
                const live = await tx.expenseGroupMember.findMany({
                    where: { id: { in: fresh }, groupId, removedAt: null },
                    select: { id: true },
                });
                if (live.length !== fresh.length)
                    throw new common_1.NotFoundException('Member not found');
            }
            await tx.groupItemClaim.deleteMany({ where: { itemId: { in: [...itemIds] } } });
            if (nextClaims.length) {
                await tx.groupItemClaim.createMany({
                    data: nextClaims.map((c) => ({ itemId: c.itemId, memberId: c.memberId, shareBp: c.shareBp })),
                });
            }
            const before = (expense.shares ?? []).map((s) => ({ memberId: s.memberId, shareAmount: num(s.shareAmount) }));
            const after = (0, group_items_1.computeItemizedShares)({
                amount: num(expense.amount),
                originalAmount: numOrNull(expense.originalAmount),
                discountAmount: numOrNull(expense.discountAmount),
                paidByMemberId: expense.paidByMemberId,
            }, items, nextClaims);
            if ((0, group_items_1.sameShares)(before, after))
                return [];
            await tx.groupExpenseShare.deleteMany({ where: { groupExpenseId: expenseId } });
            await tx.groupExpenseShare.createMany({
                data: after.map((s) => ({
                    groupExpenseId: expenseId,
                    memberId: s.memberId,
                    shareValue: s.shareValue,
                    shareAmount: s.shareAmount,
                })),
            });
            await tx.expenseGroup.update({ where: { id: groupId }, data: { ledgerVersion: { increment: 1 } } });
            return (0, group_items_1.membersWithMovedShares)(before, after);
        });
        if (moved.length) {
            this.groups.notifyMembers(groupId, actor.id, moved);
            this.mirror?.afterLedgerWrite(groupId);
        }
        return this.getItems(groupId, actor.id, expenseId);
    }
    closed() {
        return new common_1.ConflictException({ code: 'CLAIMS_CLOSED', message: 'This receipt is no longer open for claims' });
    }
    async setMyClaims(groupId, actorMemberId, expenseId, checked, opts = {}) {
        return this.mutate(groupId, actorMemberId, expenseId, ({ expense, claims, itemIds, actor }) => {
            if (!(0, group_items_1.isClaimsOpen)(expense) && !(0, group_items_1.canManageClaims)(actor, expense))
                throw this.closed();
            if (opts.strict !== false) {
                for (const id of [...checked, ...(opts.scope ?? [])]) {
                    if (!itemIds.has(id))
                        throw new common_1.NotFoundException('Item not found');
                }
            }
            const handSplit = new Set(claims.filter((c) => c.shareBp !== null).map((c) => c.itemId));
            const scope = (opts.scope ?? [...itemIds]).filter((id) => itemIds.has(id) && !(opts.skipHandSplit && handSplit.has(id)));
            return (0, group_items_1.applyOwnClaims)(claims, actor.id, scope, checked.filter((id) => itemIds.has(id)));
        });
    }
    async setClaims(groupId, actorMemberId, expenseId, entries) {
        const ids = entries.map((e) => e.memberId);
        if (new Set(ids).size !== ids.length)
            throw new common_1.BadRequestException('Duplicate claim member');
        return this.mutate(groupId, actorMemberId, expenseId, ({ expense, claims, itemIds, actor }) => {
            if (!(0, group_items_1.canManageClaims)(actor, expense)) {
                throw new common_1.ForbiddenException('Only the payer, the creator or the owner can change other people’s claims');
            }
            for (const e of entries) {
                for (const id of e.itemIds)
                    if (!itemIds.has(id))
                        throw new common_1.NotFoundException('Item not found');
                for (const [key, bp] of Object.entries(e.shareBp ?? {})) {
                    if (typeof bp !== 'number') {
                        throw new common_1.BadRequestException({ code: 'CLAIM_SHARE_INVALID', reason: 'bad_share', message: `Share of ${key} is invalid` });
                    }
                }
            }
            try {
                return (0, group_items_1.applyManagedClaims)(claims, entries);
            }
            catch {
                throw new common_1.BadRequestException({
                    code: 'CLAIM_SHARE_INVALID',
                    reason: 'not_claimed',
                    message: 'A share can only be set on a line that member claims',
                });
            }
        });
    }
    async closeClaims(groupId, actorMemberId, expenseId, reopen) {
        const actor = await this.groups.resolveActor(groupId, actorMemberId);
        const e = await this.findItemized(this.prisma, groupId, expenseId);
        if (!(0, group_items_1.canManageClaims)(actor, e))
            throw new common_1.ForbiddenException('Only the payer, the creator or the owner can close claims');
        const now = new Date();
        await this.prisma.$transaction(async (tx) => {
            await tx.groupExpense.update({ where: { id: e.id }, data: { updatedAt: new Date() } });
            await tx.groupExpense.updateMany({
                where: { id: e.id, groupId, itemized: true, deletedAt: null },
                data: { claimsOpenUntil: reopen ? (0, group_items_1.claimWindowEnd)(now) : now },
            });
        });
        return this.getItems(groupId, actor.id, e.id);
    }
};
exports.GroupItemsService = GroupItemsService;
exports.GroupItemsService = GroupItemsService = GroupItemsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        groups_service_1.GroupsService,
        cache_service_1.CacheService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], GroupItemsService);
//# sourceMappingURL=group-items.service.js.map