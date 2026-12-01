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
var GroupsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupsService = exports.PUSH_COALESCE_SECONDS = exports.MAX_SHARES = exports.FX_MANUAL_RATE_FACTOR = exports.MAX_EXPENSES = exports.LINK_CODE_MERGE_RETRY_SECONDS = exports.MAX_MEMBERS = exports.linkClaimBinding = exports.GUEST_VISIBLE_EVENT_KINDS = exports.MAX_GROUPS_OWNED = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const notifications_service_1 = require("../notifications/notifications.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const ni18n = require("../notifications/notification-i18n");
const group_ledger_1 = require("./group-ledger");
const group_ownership_service_1 = require("./group-ownership.service");
Object.defineProperty(exports, "MAX_GROUPS_OWNED", { enumerable: true, get: function () { return group_ownership_service_1.MAX_GROUPS_OWNED; } });
const group_merge_service_1 = require("./group-merge.service");
const group_budget_mirror_service_1 = require("./group-budget-mirror.service");
const group_fx_service_1 = require("./group-fx.service");
Object.defineProperty(exports, "FX_MANUAL_RATE_FACTOR", { enumerable: true, get: function () { return group_fx_service_1.FX_MANUAL_RATE_FACTOR; } });
Object.defineProperty(exports, "MAX_SHARES", { enumerable: true, get: function () { return group_fx_service_1.MAX_SHARES; } });
const group_settlements_service_1 = require("./group-settlements.service");
const group_itemized_expense_service_1 = require("./group-itemized-expense.service");
const group_mappers_1 = require("./group-mappers");
const group_util_1 = require("./group-util");
const group_items_1 = require("./group-items");
exports.GUEST_VISIBLE_EVENT_KINDS = ['member_merged'];
const linkClaimBinding = (claimTokenHash) => (0, crypto_1.createHash)('sha256').update(`grp-link-claim:${claimTokenHash}`).digest('hex');
exports.linkClaimBinding = linkClaimBinding;
exports.MAX_MEMBERS = 50;
exports.LINK_CODE_MERGE_RETRY_SECONDS = 600;
exports.MAX_EXPENSES = 5000;
exports.PUSH_COALESCE_SECONDS = 600;
const guestLinkBase = () => (process.env.GROUP_SHARE_BASE_URL || process.env.APP_PUBLIC_URL || 'https://api.ai-budget.pl').replace(/\/+$/, '');
const nameKeyOf = (name) => name.trim().toLowerCase();
let GroupsService = GroupsService_1 = class GroupsService {
    constructor(prisma, cache, notifications, rates, merger, mirror) {
        this.prisma = prisma;
        this.cache = cache;
        this.notifications = notifications;
        this.rates = rates;
        this.merger = merger;
        this.mirror = mirror;
        this.logger = new common_1.Logger(GroupsService_1.name);
        this.fx = new group_fx_service_1.GroupFxService(prisma, rates);
        this.settlements = new group_settlements_service_1.GroupSettlementsService(prisma, this);
        this.itemized = new group_itemized_expense_service_1.GroupItemizedExpenseService(prisma, this, this.fx);
    }
    afterLedgerWrite(groupId) {
        this.mirror?.afterLedgerWrite(groupId);
    }
    buildGuestUrl(token) {
        return `${guestLinkBase()}/g/${token}`;
    }
    newToken() {
        return (0, crypto_1.randomBytes)(16).toString('hex');
    }
    async resolveActor(groupId, memberId) {
        const m = await this.prisma.expenseGroupMember.findFirst({
            where: { id: memberId, groupId, removedAt: null },
            select: { id: true, userId: true, group: { select: { ownerUserId: true } } },
        });
        if (!m)
            throw new common_1.NotFoundException('Group not found');
        return { id: m.id, userId: m.userId, isOwner: !!m.userId && m.userId === m.group.ownerUserId };
    }
    async assertLiveMembers(groupId, ids, db = this.prisma) {
        const unique = [...new Set(ids)];
        const found = await db.expenseGroupMember.findMany({
            where: { id: { in: unique }, groupId, removedAt: null },
            select: { id: true },
        });
        if (found.length !== unique.length)
            throw new common_1.NotFoundException('Member not found');
    }
    async lockGroup(tx, groupId, bump = true) {
        const g = await tx.expenseGroup.update({
            where: { id: groupId },
            data: bump ? { ledgerVersion: { increment: 1 } } : { updatedAt: new Date() },
            select: { status: true },
        });
        if (g.status !== 'active') {
            throw new common_1.ForbiddenException({ code: 'GROUP_ARCHIVED', message: 'This group is archived and read-only' });
        }
    }
    async loadState(groupId) {
        const [members, expenses, settlements] = await Promise.all([
            this.prisma.expenseGroupMember.findMany({
                where: { groupId, removedAt: null },
                orderBy: { createdAt: 'asc' },
            }),
            this.prisma.groupExpense.findMany({
                where: { groupId, deletedAt: null },
                select: {
                    id: true,
                    paidByMemberId: true,
                    amount: true,
                    date: true,
                    itemized: true,
                    claimsOpenUntil: true,
                    shares: { select: { memberId: true, shareAmount: true } },
                },
            }),
            this.prisma.groupSettlement.findMany({
                where: { groupId, voidedAt: null },
                select: { id: true, fromMemberId: true, toMemberId: true, amount: true },
            }),
        ]);
        const ledgerExpenses = expenses.map((e) => ({
            id: e.id,
            paidByMemberId: e.paidByMemberId,
            amount: Number(e.amount),
            date: e.date,
            shares: e.shares.map((s) => ({ memberId: s.memberId, shareAmount: Number(s.shareAmount) })),
        }));
        const ledgerSettlements = settlements.map((s) => ({
            id: s.id,
            fromMemberId: s.fromMemberId,
            toMemberId: s.toMemberId,
            amount: Number(s.amount),
        }));
        const ledger = (0, group_ledger_1.computeGroupLedger)(members.map((m) => ({ id: m.id })), ledgerExpenses, ledgerSettlements);
        const now = new Date();
        const hasOpenItemClaims = expenses.some((e) => (0, group_items_1.isClaimsOpen)({ itemized: e.itemized === true, claimsOpenUntil: e.claimsOpenUntil ?? null }, now));
        return { members, ledgerExpenses, ledger, hasOpenItemClaims };
    }
    async fireGroupActivityPush(groupId, groupName, actorMemberId, onlyMemberIds) {
        const recipients = await this.prisma.expenseGroupMember.findMany({
            where: {
                groupId,
                removedAt: null,
                userId: { not: null },
                id: onlyMemberIds ? { in: onlyMemberIds.filter((id) => id !== actorMemberId) } : { not: actorMemberId },
            },
            select: { userId: true },
        });
        for (const r of recipients) {
            if (!r.userId)
                continue;
            if (!(await this.cache.setIfAbsent(`grp:push:${groupId}:${r.userId}`, exports.PUSH_COALESCE_SECONDS)))
                continue;
            await this.notifications.sendToUser(r.userId, (lang) => ni18n.groupActivityTitle(lang, groupName), (lang) => ni18n.groupActivityBody(lang), { groupId }, 'group_activity');
        }
    }
    notifyMembers(groupId, actorMemberId, memberIds) {
        const ids = memberIds.filter((id) => id !== actorMemberId);
        if (ids.length === 0)
            return;
        void this.prisma.expenseGroup
            .findUnique({ where: { id: groupId }, select: { name: true } })
            .then((g) => (g ? this.fireGroupActivityPush(groupId, g.name, actorMemberId, ids) : undefined))
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupsService.notifyMembers'));
    }
    notifyActivity(groupId, actorMemberId) {
        void this.prisma.expenseGroup
            .findUnique({ where: { id: groupId }, select: { name: true } })
            .then((g) => (g ? this.fireGroupActivityPush(groupId, g.name, actorMemberId) : undefined))
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupsService.fireGroupActivityPush'));
    }
    async getDetail(groupId, memberId) {
        const group = await this.prisma.expenseGroup.findUnique({ where: { id: groupId } });
        if (!group)
            throw new common_1.NotFoundException('Group not found');
        const { members, ledgerExpenses, ledger, hasOpenItemClaims } = await this.loadState(groupId);
        const me = members.find((m) => m.id === memberId);
        if (!me)
            throw new common_1.NotFoundException('Group not found');
        const ownerMember = members.find((m) => m.userId && m.userId === group.ownerUserId);
        return {
            id: group.id,
            name: group.name,
            emoji: group.emoji ?? null,
            currencyCode: group.currencyCode,
            status: group.status,
            guestAccess: group.guestAccess,
            isOwner: !!me.userId && me.userId === group.ownerUserId,
            ownerMemberId: ownerMember?.id ?? null,
            isOrphaned: group.ownerUserId === null,
            canAdopt: group.ownerUserId === null && group.status === 'active' && (0, group_ownership_service_1.isAdoptionEligible)(me, group.orphanedAt),
            myMemberId: me.id,
            members: members.map((m) => (0, group_mappers_1.toMember)(m)),
            balances: ledger.balances,
            suggestedTransfers: ledger.suggestedTransfers,
            ledgerVersion: group.ledgerVersion,
            guestUrl: this.buildGuestUrl(group.guestToken),
            myShareThisMonth: (0, group_ledger_1.myShareThisMonth)(me.id, ledgerExpenses),
            hasOpenItemClaims: group.status === 'active' && hasOpenItemClaims === true,
        };
    }
    async listGroups(userId) {
        const memberships = await this.prisma.expenseGroupMember.findMany({
            where: { userId, removedAt: null },
            select: { id: true, group: { select: { id: true, name: true, emoji: true, currencyCode: true, status: true } } },
            orderBy: { createdAt: 'desc' },
        });
        return Promise.all(memberships.map(async (m) => {
            const { members, ledger } = await this.loadState(m.group.id);
            return {
                id: m.group.id,
                name: m.group.name,
                emoji: m.group.emoji ?? null,
                currencyCode: m.group.currencyCode,
                status: m.group.status,
                memberCount: members.length,
                myBalance: ledger.balances.find((b) => b.memberId === m.id)?.netAmount ?? 0,
            };
        }));
    }
    async getActivity(groupId, before, limit = 50, opts = {}) {
        const take = Math.min(Math.max(limit, 1), 100);
        const createdAt = before ? { lt: new Date(before) } : undefined;
        const [expenses, settlements, events] = await Promise.all([
            this.prisma.groupExpense.findMany({
                where: { groupId, ...(createdAt ? { createdAt } : {}) },
                include: { shares: true },
                orderBy: { createdAt: 'desc' },
                take: take + 1,
            }),
            this.prisma.groupSettlement.findMany({
                where: { groupId, ...(createdAt ? { createdAt } : {}) },
                orderBy: { createdAt: 'desc' },
                take: take + 1,
            }),
            this.prisma.groupMemberEvent.findMany({
                where: {
                    groupId,
                    ...(createdAt ? { createdAt } : {}),
                    ...(opts.guestView ? { kind: { in: exports.GUEST_VISIBLE_EVENT_KINDS } } : {}),
                },
                orderBy: { createdAt: 'desc' },
                take: take + 1,
            }),
        ]);
        const eventViews = await this.toEventViews(groupId, events);
        const all = [
            ...expenses.map((e) => ({ kind: 'expense', at: new Date(e.createdAt).toISOString(), expense: (0, group_mappers_1.toExpense)(e) })),
            ...settlements.map((s) => ({ kind: 'settlement', at: new Date(s.createdAt).toISOString(), settlement: (0, group_mappers_1.toSettlement)(s) })),
            ...eventViews.map((ev) => ({ kind: 'event', at: ev.createdAt, event: ev })),
        ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
        const items = all.slice(0, take);
        return { items, nextBefore: all.length > take ? items[items.length - 1].at : null };
    }
    async toEventViews(groupId, events) {
        if (events.length === 0)
            return [];
        const ids = [
            ...new Set(events.flatMap((e) => [e.actorMemberId, e.targetMemberId]).filter((x) => !!x)),
        ];
        const rows = ids.length
            ? await this.prisma.expenseGroupMember.findMany({
                where: { groupId, id: { in: ids } },
                select: { id: true, displayName: true },
            })
            : [];
        const names = new Map(rows.map((r) => [r.id, r.displayName]));
        return events.map((e) => ({
            id: e.id,
            kind: e.kind,
            actorMemberId: e.actorMemberId ?? null,
            subjectMemberId: e.subjectMemberId,
            subjectName: e.subjectName,
            targetMemberId: e.targetMemberId ?? null,
            targetName: e.targetMemberId ? (names.get(e.targetMemberId) ?? null) : null,
            actorName: e.actorMemberId ? (names.get(e.actorMemberId) ?? null) : null,
            createdAt: new Date(e.createdAt).toISOString(),
        }));
    }
    async createGroup(userId, userName, dto) {
        const owned = await this.prisma.expenseGroup.count({ where: { ownerUserId: userId, status: 'active' } });
        if (owned >= group_ownership_service_1.MAX_GROUPS_OWNED) {
            throw new common_1.BadRequestException({ code: 'GROUP_LIMIT', message: `You can own at most ${group_ownership_service_1.MAX_GROUPS_OWNED} active groups` });
        }
        const ownerName = (dto.myDisplayName?.trim() || userName || 'Me').slice(0, 40);
        const names = [ownerName, ...(dto.memberNames ?? [])];
        if (names.length > exports.MAX_MEMBERS) {
            throw new common_1.BadRequestException({ code: 'GROUP_MEMBER_LIMIT', message: `A group has at most ${exports.MAX_MEMBERS} members` });
        }
        const keys = names.map(nameKeyOf);
        if (new Set(keys).size !== keys.length) {
            throw new common_1.BadRequestException({ code: 'MEMBER_NAME_TAKEN', message: 'Member names must be unique' });
        }
        const group = await this.prisma.expenseGroup.create({
            data: {
                name: dto.name.trim(),
                emoji: dto.emoji ?? null,
                currencyCode: dto.currencyCode,
                ownerUserId: userId,
                guestToken: this.newToken(),
                members: {
                    create: names.map((n, i) => ({
                        displayName: n,
                        nameKey: keys[i],
                        userId: i === 0 ? userId : null,
                        joinedVia: i === 0 ? 'owner' : 'placeholder',
                    })),
                },
            },
            include: { members: { select: { id: true, userId: true } } },
        });
        const me = group.members.find((m) => m.userId === userId);
        return this.getDetail(group.id, me.id);
    }
    async preview(userId, guestToken) {
        if (typeof guestToken !== 'string' || guestToken.length < 8 || guestToken.length > 128) {
            throw new common_1.NotFoundException('Group not found');
        }
        const group = await this.prisma.expenseGroup.findUnique({ where: { guestToken } });
        if (!group || !group.guestAccess)
            throw new common_1.NotFoundException('Group not found');
        const [mine, unclaimed] = await Promise.all([
            this.prisma.expenseGroupMember.findFirst({ where: { groupId: group.id, userId } }),
            this.prisma.expenseGroupMember.findMany({
                where: { groupId: group.id, userId: null, claimTokenHash: null, removedAt: null },
                select: { id: true, displayName: true },
                orderBy: { createdAt: 'asc' },
            }),
        ]);
        const live = mine && !mine.removedAt ? mine : null;
        return {
            groupName: group.name,
            emoji: group.emoji ?? null,
            currencyCode: group.currencyCode,
            status: group.status,
            alreadyMember: !!live,
            ...(live ? { myMemberId: live.id, groupId: group.id } : {}),
            unclaimed: unclaimed.map((m) => ({ id: m.id, displayName: m.displayName })),
        };
    }
    async join(userId, dto) {
        const group = await this.prisma.expenseGroup.findUnique({ where: { guestToken: dto.guestToken } });
        if (!group || !group.guestAccess)
            throw new common_1.NotFoundException('Group not found');
        const existing = await this.prisma.expenseGroupMember.findFirst({ where: { groupId: group.id, userId } });
        const archived = () => new common_1.ForbiddenException({ code: 'GROUP_ARCHIVED', message: 'This group is archived and read-only' });
        if (existing) {
            if (!existing.removedAt)
                return this.getDetail(group.id, existing.id);
            if (existing.removedByOwner) {
                throw new common_1.ForbiddenException({ code: 'GROUP_REMOVED', message: 'You were removed from this group' });
            }
            if (group.status === 'archived')
                throw archived();
            await this.withMemberSlot(group.id, (tx) => tx.expenseGroupMember.update({ where: { id: existing.id }, data: { removedAt: null, removedByOwner: false, claimedAt: new Date() } }));
            return this.getDetail(group.id, existing.id);
        }
        if (group.status === 'archived')
            throw archived();
        if (dto.memberId) {
            const res = await this.prisma.expenseGroupMember.updateMany({
                where: { id: dto.memberId, groupId: group.id, userId: null, claimTokenHash: null, removedAt: null },
                data: { userId, claimedAt: new Date(), joinedVia: 'app_link' },
            });
            if (res.count === 0) {
                throw new common_1.ConflictException({ code: 'MEMBER_TAKEN', message: 'That name was just taken' });
            }
            return this.getDetail(group.id, dto.memberId);
        }
        if (!dto.displayName) {
            throw new common_1.BadRequestException('memberId or displayName is required');
        }
        const member = await this.createMember(group.id, dto.displayName, userId, undefined, 'app_link');
        return this.getDetail(group.id, member.id);
    }
    async withMemberSlot(groupId, fn) {
        return this.prisma.$transaction(async (tx) => {
            await tx.expenseGroup.update({ where: { id: groupId }, data: { updatedAt: new Date() } });
            const count = await tx.expenseGroupMember.count({ where: { groupId, removedAt: null } });
            if (count >= exports.MAX_MEMBERS) {
                throw new common_1.BadRequestException({ code: 'GROUP_MEMBER_LIMIT', message: `A group has at most ${exports.MAX_MEMBERS} members` });
            }
            return fn(tx);
        });
    }
    async createMember(groupId, displayName, userId, claimTokenHash, joinedVia = claimTokenHash ? 'guest' : userId ? 'app_link' : 'placeholder') {
        try {
            return await this.withMemberSlot(groupId, (tx) => tx.expenseGroupMember.create({
                data: {
                    groupId,
                    displayName,
                    nameKey: nameKeyOf(displayName),
                    userId,
                    joinedVia,
                    ...(claimTokenHash ? { claimTokenHash, claimedAt: new Date() } : {}),
                },
            }));
        }
        catch (e) {
            if ((0, group_util_1.isP2002)(e)) {
                throw new common_1.ConflictException({ code: 'MEMBER_NAME_TAKEN', message: 'A member with that name already exists' });
            }
            throw e;
        }
    }
    async updateGroup(groupId, memberId, dto) {
        const group = await this.prisma.expenseGroup.findUnique({ where: { id: groupId } });
        if (!group)
            throw new common_1.NotFoundException('Group not found');
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name.trim();
        if (dto.emoji !== undefined)
            data.emoji = dto.emoji;
        if (dto.guestAccess !== undefined)
            data.guestAccess = dto.guestAccess;
        if (dto.currencyCode !== undefined && dto.currencyCode !== group.currencyCode) {
            const expenseCount = await this.prisma.groupExpense.count({ where: { groupId } });
            if (expenseCount > 0) {
                throw new common_1.BadRequestException({
                    code: 'CURRENCY_LOCKED',
                    message: 'The currency cannot change once the group has expenses',
                });
            }
            data.currencyCode = dto.currencyCode;
        }
        if (Object.keys(data).length > 0) {
            await this.prisma.expenseGroup.update({ where: { id: groupId }, data });
        }
        return this.getDetail(groupId, memberId);
    }
    async rotateLink(groupId) {
        const token = this.newToken();
        await this.prisma.$transaction(async (tx) => {
            await tx.expenseGroup.update({ where: { id: groupId }, data: { guestToken: token } });
            await tx.expenseGroupMember.updateMany({
                where: { groupId },
                data: { claimTokenHash: null, claimedAt: null },
            });
        });
        return { guestUrl: this.buildGuestUrl(token) };
    }
    async archive(groupId, memberId, force = false) {
        const { ledger } = await this.loadState(groupId);
        const open = ledger.balances.some((b) => Math.abs(b.netAmount) > 0.005);
        if (open && !force) {
            throw new common_1.ConflictException({ code: 'OPEN_BALANCES', message: 'The group still has open balances' });
        }
        await this.prisma.expenseGroup.update({
            where: { id: groupId },
            data: { status: 'archived', archivedAt: new Date() },
        });
        return this.getDetail(groupId, memberId);
    }
    async deleteGroup(groupId) {
        if (!this.mirror) {
            await this.prisma.expenseGroup.delete({ where: { id: groupId } });
            return;
        }
        const mirror = this.mirror;
        await this.prisma.$transaction(async (tx) => {
            await mirror.teardownGroup(tx, groupId);
            await tx.expenseGroup.delete({ where: { id: groupId } });
        });
    }
    async addMember(groupId, memberId, dto) {
        await this.resolveActor(groupId, memberId);
        const m = await this.createMember(groupId, dto.displayName, null);
        return (0, group_mappers_1.toMember)(m);
    }
    async updateMember(groupId, memberId, targetId, dto) {
        const actor = await this.resolveActor(groupId, memberId);
        const target = await this.prisma.expenseGroupMember.findFirst({
            where: { id: targetId, groupId, removedAt: null },
        });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        const self = target.id === actor.id;
        const data = {};
        if (dto.displayName !== undefined) {
            if (!self && !actor.isOwner)
                throw new common_1.ForbiddenException('Only the member or the owner can rename');
            data.displayName = dto.displayName;
            data.nameKey = nameKeyOf(dto.displayName);
        }
        if (dto.paymentMethod !== undefined || dto.paymentHandle !== undefined) {
            if (!self)
                throw new common_1.ForbiddenException('Payment info can only be set by the member themself');
            if (dto.paymentMethod !== undefined)
                data.paymentMethod = dto.paymentMethod;
            if (dto.paymentHandle !== undefined)
                data.paymentHandle = dto.paymentHandle;
        }
        if (Object.keys(data).length === 0)
            return (0, group_mappers_1.toMember)(target);
        try {
            const updated = await this.prisma.expenseGroupMember.update({ where: { id: target.id }, data });
            return (0, group_mappers_1.toMember)(updated);
        }
        catch (e) {
            if ((0, group_util_1.isP2002)(e)) {
                throw new common_1.ConflictException({ code: 'MEMBER_NAME_TAKEN', message: 'A member with that name already exists' });
            }
            throw e;
        }
    }
    async removeMember(groupId, memberId, targetId) {
        const actor = await this.resolveActor(groupId, memberId);
        const target = await this.prisma.expenseGroupMember.findFirst({
            where: { id: targetId, groupId, removedAt: null },
            select: { id: true, userId: true },
        });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        const self = target.id === actor.id;
        if (!self && !actor.isOwner)
            throw new common_1.ForbiddenException('Only the owner can remove another member');
        if (self && actor.isOwner) {
            throw new common_1.BadRequestException({ code: 'OWNER_CANNOT_LEAVE', message: 'The owner cannot leave the group' });
        }
        await this.prisma.$transaction(async (tx) => {
            await this.lockGroup(tx, groupId, false);
            await this.assertLiveMembers(groupId, [target.id], tx);
            const { ledger } = await this.loadState(groupId);
            const bal = ledger.balances.find((b) => b.memberId === target.id)?.netAmount ?? 0;
            if (Math.abs(bal) > 0.005) {
                throw new common_1.ConflictException({ code: 'NONZERO_BALANCE', message: 'The balance must be settled before removing a member' });
            }
            const openClaims = () => tx.groupExpense.findMany({
                where: {
                    groupId,
                    deletedAt: null,
                    itemized: true,
                    claimsOpenUntil: { gt: new Date() },
                    items: { some: { claims: { some: { memberId: target.id } } } },
                },
                select: { id: true },
            });
            const first = (await openClaims()) ?? [];
            for (const e of first)
                await tx.groupExpense.update({ where: { id: e.id }, data: { updatedAt: new Date() } });
            if (first.length && ((await openClaims()) ?? []).length) {
                throw new common_1.ConflictException({
                    code: 'MEMBER_HAS_OPEN_CLAIMS',
                    message: 'Release this member’s line claims on open receipts before removing them',
                });
            }
            await tx.expenseGroupMember.update({
                where: { id: target.id },
                data: { removedAt: new Date(), claimTokenHash: null, removedByOwner: !self },
            });
            await this.mirror?.teardownMember(tx, target.id);
        });
    }
    async resetClaim(groupId, actorMemberId, targetId) {
        const target = await this.prisma.expenseGroupMember.findFirst({
            where: { id: targetId, groupId, removedAt: null },
            select: { id: true, userId: true, displayName: true, claimTokenHash: true },
        });
        if (!target || target.userId)
            throw new common_1.NotFoundException('Member not found');
        const notClaimed = () => new common_1.ConflictException({ code: 'NOT_CLAIMED', message: 'Nobody has signed in as this member' });
        if (!target.claimTokenHash)
            throw notClaimed();
        const updated = await this.prisma.$transaction(async (tx) => {
            const res = await tx.expenseGroupMember.updateMany({
                where: { id: target.id, groupId, userId: null, removedAt: null, claimTokenHash: target.claimTokenHash },
                data: { claimTokenHash: null, claimedAt: null, paymentMethod: null, paymentHandle: null },
            });
            if (res.count === 0)
                throw notClaimed();
            await tx.groupMemberEvent.create({
                data: {
                    groupId,
                    kind: 'claim_reset',
                    actorMemberId,
                    subjectMemberId: target.id,
                    targetMemberId: null,
                    subjectName: target.displayName,
                },
            });
            return tx.expenseGroupMember.findFirst({ where: { id: target.id, groupId } });
        });
        if (!updated)
            throw notClaimed();
        return (0, group_mappers_1.toMember)(updated);
    }
    createSettlement(groupId, memberId, dto) {
        return this.settlements.create(groupId, memberId, dto);
    }
    voidSettlement(groupId, memberId, settlementId) {
        return this.settlements.void(groupId, memberId, settlementId);
    }
    fxPreview(groupId, currency) {
        return this.fx.fxPreview(groupId, currency);
    }
    async createExpense(groupId, memberId, dto) {
        const actor = await this.resolveActor(groupId, memberId);
        const dup = await this.prisma.groupExpense.findFirst({
            where: { groupId, clientRequestId: dto.clientRequestId },
            select: { id: true },
        });
        if (dup)
            return this.getDetail(groupId, actor.id);
        const count = await this.prisma.groupExpense.count({ where: { groupId } });
        if (count >= exports.MAX_EXPENSES) {
            throw new common_1.BadRequestException({ code: 'EXPENSE_LIMIT', message: `A group has at most ${exports.MAX_EXPENSES} expenses` });
        }
        if (dto.items !== undefined)
            return this.itemized.create(groupId, actor.id, dto);
        if (dto.discountAmount !== undefined) {
            throw new common_1.BadRequestException({ code: 'EXPENSE_NOT_ITEMIZED', message: 'A discount needs line items' });
        }
        if (!dto.splitType || !dto.shares)
            throw new common_1.BadRequestException('splitType and shares are required');
        const splitType = dto.splitType;
        const shares = dto.shares;
        await this.assertLiveMembers(groupId, [dto.paidByMemberId, ...shares.map((s) => s.memberId)]);
        const groupCurrency = await this.fx.groupCurrencyOf(groupId);
        const conv = await this.fx.convertEntry(dto.amount, dto.currencyCode ?? groupCurrency, groupCurrency, dto.fxRate);
        const resolved = this.fx.resolveFxShares(conv.amount, conv.fx.originalAmount, splitType, shares);
        try {
            await this.prisma.$transaction(async (tx) => {
                await this.lockGroup(tx, groupId);
                await this.assertLiveMembers(groupId, [dto.paidByMemberId, ...shares.map((s) => s.memberId)], tx);
                await tx.groupExpense.create({
                    data: {
                        groupId,
                        description: dto.description,
                        amount: conv.amount,
                        ...conv.fx,
                        date: (0, group_util_1.toDateOnly)(dto.date),
                        paidByMemberId: dto.paidByMemberId,
                        splitType,
                        createdByMemberId: actor.id,
                        clientRequestId: dto.clientRequestId,
                        shares: {
                            create: resolved.map((s) => ({
                                memberId: s.memberId,
                                shareValue: s.shareValue,
                                shareAmount: s.shareAmount,
                            })),
                        },
                    },
                });
            });
        }
        catch (e) {
            if ((0, group_util_1.isP2002)(e))
                return this.getDetail(groupId, actor.id);
            throw e;
        }
        this.notifyActivity(groupId, actor.id);
        this.mirror?.afterLedgerWrite(groupId);
        return this.getDetail(groupId, actor.id);
    }
    async updateExpense(groupId, memberId, expenseId, dto) {
        const actor = await this.resolveActor(groupId, memberId);
        const expense = await this.prisma.groupExpense.findFirst({
            where: { id: expenseId, groupId, deletedAt: null },
            include: { shares: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        if (!actor.isOwner && expense.createdByMemberId !== actor.id && expense.paidByMemberId !== actor.id) {
            throw new common_1.ForbiddenException('Only the creator, the payer or the owner can edit this expense');
        }
        if (expense.itemized)
            return this.itemized.update(groupId, actor.id, expense, dto);
        if (dto.items !== undefined || dto.discountAmount !== undefined) {
            throw new common_1.BadRequestException({ code: 'EXPENSE_NOT_ITEMIZED', message: 'This expense has no line items' });
        }
        const splitType = dto.splitType ?? expense.splitType;
        const paidBy = dto.paidByMemberId ?? expense.paidByMemberId;
        if (dto.splitType && dto.splitType !== 'equal' && dto.splitType !== expense.splitType && !dto.shares) {
            throw new common_1.BadRequestException('shares are required when the split type changes');
        }
        if (splitType === 'exact' && dto.amount !== undefined && !dto.shares) {
            throw new common_1.BadRequestException('shares are required when the amount of an exact split changes');
        }
        const rawShares = dto.shares ??
            expense.shares.map((s) => ({
                memberId: s.memberId,
                value: s.shareValue == null ? undefined : Number(s.shareValue),
            }));
        await this.assertLiveMembers(groupId, [paidBy, ...rawShares.map((s) => s.memberId)]);
        const { amount, originalAmount, fxData } = await this.fx.resolveEditFigures(groupId, expense, dto);
        const resolved = this.fx.resolveFxShares(amount, originalAmount, splitType, rawShares);
        await this.prisma.$transaction(async (tx) => {
            await this.lockGroup(tx, groupId);
            await this.assertLiveMembers(groupId, [paidBy, ...rawShares.map((s) => s.memberId)], tx);
            await tx.groupExpenseShare.deleteMany({ where: { groupExpenseId: expense.id } });
            await tx.groupExpense.update({
                where: { id: expense.id },
                data: {
                    description: dto.description ?? expense.description,
                    amount,
                    ...fxData,
                    date: dto.date ? (0, group_util_1.toDateOnly)(dto.date) : expense.date,
                    paidByMemberId: paidBy,
                    splitType,
                    shares: {
                        create: resolved.map((s) => ({
                            memberId: s.memberId,
                            shareValue: s.shareValue,
                            shareAmount: s.shareAmount,
                        })),
                    },
                },
            });
        });
        this.notifyActivity(groupId, actor.id);
        this.mirror?.afterLedgerWrite(groupId);
        return this.getDetail(groupId, actor.id);
    }
    async deleteExpense(groupId, memberId, expenseId) {
        const actor = await this.resolveActor(groupId, memberId);
        const expense = await this.prisma.groupExpense.findFirst({
            where: { id: expenseId, groupId, deletedAt: null },
            select: { id: true, createdByMemberId: true, paidByMemberId: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        if (!actor.isOwner && expense.createdByMemberId !== actor.id && expense.paidByMemberId !== actor.id) {
            throw new common_1.ForbiddenException('Only the creator, the payer or the owner can delete this expense');
        }
        await this.prisma.$transaction(async (tx) => {
            await this.lockGroup(tx, groupId);
            await tx.groupExpense.update({
                where: { id: expense.id },
                data: { deletedAt: new Date(), deletedByMemberId: actor.id },
            });
        });
        this.mirror?.afterLedgerWrite(groupId);
        return this.getDetail(groupId, actor.id);
    }
    async guestNet(groupId, memberId) {
        try {
            const [{ ledger }, currencyCode] = await Promise.all([this.loadState(groupId), this.fx.groupCurrencyOf(groupId)]);
            const bal = ledger.balances.find((b) => b.memberId === memberId)?.netAmount ?? 0;
            return { balance: Math.round(bal * 100) / 100, currencyCode };
        }
        catch {
            return null;
        }
    }
    async linkGuest(userId, code, opts = {}) {
        const key = `grp:link:${code}`;
        const payload = await this.cache.getAndDelete(key);
        const gone = () => new common_1.GoneException({ code: 'LINK_CODE_INVALID', message: 'This link code is invalid or has expired' });
        if (!payload?.groupId || !payload?.memberId || !payload?.guestToken || !payload?.claim)
            throw gone();
        const restore = async () => {
            const remaining = typeof payload.exp === 'number' ? Math.ceil((payload.exp - Date.now()) / 1000) : 0;
            if (remaining > 0)
                await this.cache.set(key, payload, Math.min(remaining, exports.LINK_CODE_MERGE_RETRY_SECONDS));
        };
        if (opts.merge === true && payload.mergeUserId && payload.mergeUserId !== userId) {
            await restore();
            throw gone();
        }
        const group = await this.prisma.expenseGroup.findUnique({
            where: { id: payload.groupId },
            select: { guestToken: true, guestAccess: true, status: true, ownerUserId: true },
        });
        if (!group || group.guestToken !== payload.guestToken || !group.guestAccess || group.status !== 'active') {
            throw gone();
        }
        const member = await this.prisma.expenseGroupMember.findFirst({
            where: { id: payload.memberId, groupId: payload.groupId, removedAt: null },
            select: { id: true, userId: true, claimTokenHash: true, displayName: true },
        });
        if (!member || member.userId)
            throw gone();
        if (!member.claimTokenHash || (0, exports.linkClaimBinding)(member.claimTokenHash) !== payload.claim)
            throw gone();
        const existing = await this.prisma.expenseGroupMember.findFirst({
            where: { groupId: payload.groupId, userId },
            select: { id: true, displayName: true, removedAt: true },
        });
        if (existing) {
            const canMerge = !existing.removedAt && !!this.merger;
            if (canMerge && opts.merge === true) {
                await this.merger.mergeViaLinkCode(payload.groupId, existing.id, member.id, member.claimTokenHash);
                return this.getDetail(payload.groupId, existing.id);
            }
            if (canMerge) {
                payload.mergeUserId = userId;
                await restore();
            }
            const net = canMerge ? await this.guestNet(payload.groupId, member.id) : null;
            throw new common_1.ConflictException({
                code: 'ALREADY_MEMBER',
                message: `You're already in this group as ${existing.displayName}`,
                details: {
                    canMerge,
                    guestName: member.displayName,
                    myName: existing.displayName,
                    ...(net ? { guestBalance: net.balance, currencyCode: net.currencyCode } : {}),
                },
            });
        }
        try {
            const res = await this.prisma.expenseGroupMember.updateMany({
                where: { id: member.id, groupId: payload.groupId, userId: null, claimTokenHash: member.claimTokenHash },
                data: { userId, claimedAt: null, claimTokenHash: null, joinedVia: 'guest_linked', linkedAt: new Date() },
            });
            if (res.count === 0)
                throw gone();
        }
        catch (e) {
            if ((0, group_util_1.isP2002)(e)) {
                throw new common_1.ConflictException({ code: 'ALREADY_MEMBER', message: "You're already in this group" });
            }
            throw e;
        }
        return this.getDetail(payload.groupId, member.id);
    }
};
exports.GroupsService = GroupsService;
exports.GroupsService = GroupsService = GroupsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Optional)()),
    __param(5, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        notifications_service_1.NotificationsService,
        exchange_rate_service_1.ExchangeRateService,
        group_merge_service_1.GroupMergeService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], GroupsService);
//# sourceMappingURL=groups.service.js.map