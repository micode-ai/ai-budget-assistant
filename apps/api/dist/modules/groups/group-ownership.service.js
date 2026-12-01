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
var GroupOwnershipService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupOwnershipService = exports.FORMER_MEMBER_NAME = exports.MAX_GROUPS_OWNED = void 0;
exports.isAdoptionEligible = isAdoptionEligible;
exports.adoptIfOrphaned = adoptIfOrphaned;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
exports.MAX_GROUPS_OWNED = 20;
exports.FORMER_MEMBER_NAME = 'Former member';
const nameKeyOf = (name) => name.trim().toLowerCase();
function isAdoptionEligible(m, orphanedAt) {
    if (!orphanedAt || !m.userId || m.removedAt)
        return false;
    const since = Math.max(m.createdAt.getTime(), m.claimedAt?.getTime() ?? 0, m.linkedAt?.getTime() ?? 0);
    return since < orphanedAt.getTime();
}
async function adoptIfOrphaned(db, args) {
    const owned = await db.expenseGroup.count({ where: { ownerUserId: args.userId, status: 'active' } });
    if (owned >= exports.MAX_GROUPS_OWNED)
        return 'limit';
    return db.$transaction(async (tx) => {
        const group = await tx.expenseGroup.findUnique({
            where: { id: args.groupId },
            select: { ownerUserId: true, orphanedAt: true },
        });
        if (!group || group.ownerUserId !== null)
            return 'has_owner';
        const me = await tx.expenseGroupMember.findFirst({
            where: { id: args.memberId, groupId: args.groupId },
            select: { userId: true, displayName: true, removedAt: true, createdAt: true, claimedAt: true, linkedAt: true },
        });
        if (!me || me.userId !== args.userId || !isAdoptionEligible(me, group.orphanedAt))
            return 'not_eligible';
        const res = await tx.expenseGroup.updateMany({
            where: { id: args.groupId, ownerUserId: null },
            data: { ownerUserId: args.userId, orphanedAt: null },
        });
        if (res.count === 0)
            return 'has_owner';
        await tx.groupMemberEvent.create({
            data: {
                groupId: args.groupId,
                kind: 'owner_transferred',
                actorMemberId: args.memberId,
                subjectMemberId: args.memberId,
                targetMemberId: args.memberId,
                subjectName: me.displayName ?? '',
            },
        });
        return 'adopted';
    });
}
let GroupOwnershipService = GroupOwnershipService_1 = class GroupOwnershipService {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.logger = new common_1.Logger(GroupOwnershipService_1.name);
    }
    notifyNewOwner(groupId, userId) {
        void this.prisma.expenseGroup
            .findUnique({ where: { id: groupId }, select: { name: true } })
            .then((g) => g
            ? this.notifications.sendToUser(userId, (lang) => ni18n.groupOwnerTitle(lang, g.name), (lang) => ni18n.groupOwnerBody(lang), { groupId }, 'group_activity')
            : undefined)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupOwnershipService.notifyNewOwner'));
    }
    async transfer(groupId, actor, targetMemberId) {
        const invalid = () => new common_1.BadRequestException({
            code: 'OWNER_TARGET_INVALID',
            message: 'Only another member who uses the app can become the owner',
        });
        if (targetMemberId === actor.memberId)
            throw invalid();
        const target = await this.prisma.expenseGroupMember.findFirst({
            where: { id: targetMemberId, groupId, removedAt: null },
            select: { id: true, userId: true, user: { select: { isActive: true } } },
        });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        if (!target.userId || !target.user?.isActive || target.userId === actor.userId)
            throw invalid();
        const owned = await this.prisma.expenseGroup.count({ where: { ownerUserId: target.userId, status: 'active' } });
        if (owned >= exports.MAX_GROUPS_OWNED) {
            throw new common_1.ConflictException({ code: 'OWNER_LIMIT', message: `They already own ${exports.MAX_GROUPS_OWNED} active groups` });
        }
        const me = await this.prisma.expenseGroupMember.findFirst({
            where: { id: actor.memberId, groupId },
            select: { displayName: true },
        });
        await this.prisma.$transaction(async (tx) => {
            const cas = await tx.expenseGroup.updateMany({
                where: { id: groupId, ownerUserId: actor.userId },
                data: { ownerUserId: target.userId },
            });
            if (cas.count === 0) {
                throw new common_1.ConflictException({ code: 'OWNER_CHANGED', message: 'The owner changed, refresh and retry' });
            }
            await tx.groupMemberEvent.create({
                data: {
                    groupId,
                    kind: 'owner_transferred',
                    actorMemberId: actor.memberId,
                    subjectMemberId: actor.memberId,
                    targetMemberId: target.id,
                    subjectName: me?.displayName ?? '',
                },
            });
        });
        this.notifyNewOwner(groupId, target.userId);
    }
    async adopt(groupId, memberId, userId) {
        const res = await adoptIfOrphaned(this.prisma, { groupId, userId, memberId });
        if (res === 'limit') {
            throw new common_1.ConflictException({ code: 'OWNER_LIMIT', message: `You already own ${exports.MAX_GROUPS_OWNED} active groups` });
        }
        if (res === 'not_eligible') {
            throw new common_1.ForbiddenException({
                code: 'ADOPT_NOT_ELIGIBLE',
                message: 'Only a member who was in the group before it lost its owner can adopt it',
            });
        }
        if (res === 'has_owner') {
            throw new common_1.ConflictException({ code: 'GROUP_HAS_OWNER', message: 'This group already has an owner' });
        }
    }
    async leavePlatform(userId, opts, then) {
        const notify = [];
        const result = await this.prisma.$transaction(async (tx) => {
            await this.departure(userId, tx, notify);
            if (opts.anonymize)
                await this.anonymize(userId, tx);
            return then(tx);
        }, { timeout: 30000 });
        for (const n of notify)
            this.notifyNewOwner(n.groupId, n.userId);
        return result;
    }
    async handleOwnerDeparture(userId) {
        const notify = [];
        const out = await this.prisma.$transaction((tx) => this.departure(userId, tx, notify), { timeout: 30000 });
        for (const n of notify)
            this.notifyNewOwner(n.groupId, n.userId);
        return out;
    }
    async departure(userId, db, notify) {
        const groups = await db.expenseGroup.findMany({ where: { ownerUserId: userId }, select: { id: true } });
        let transferred = 0;
        let orphaned = 0;
        for (const g of groups) {
            const successor = await db.expenseGroupMember.findFirst({
                where: { groupId: g.id, removedAt: null, userId: { not: userId }, user: { isActive: true } },
                orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
                select: { id: true, userId: true },
            });
            const leaving = await db.expenseGroupMember.findFirst({
                where: { groupId: g.id, userId },
                select: { id: true, displayName: true },
            });
            const nextOwner = successor?.userId ?? null;
            const cas = await db.expenseGroup.updateMany({
                where: { id: g.id, ownerUserId: userId },
                data: { ownerUserId: nextOwner, orphanedAt: nextOwner ? null : new Date() },
            });
            if (cas.count === 0)
                continue;
            if (leaving) {
                await db.groupMemberEvent.create({
                    data: {
                        groupId: g.id,
                        kind: 'owner_transferred',
                        actorMemberId: null,
                        subjectMemberId: leaving.id,
                        targetMemberId: successor?.id ?? null,
                        subjectName: leaving.displayName,
                    },
                });
            }
            if (nextOwner) {
                transferred++;
                notify.push({ groupId: g.id, userId: nextOwner });
            }
            else {
                orphaned++;
            }
        }
        if (groups.length > 0) {
            this.logger.log(`owner departure: ${transferred} group(s) handed on, ${orphaned} orphaned`);
        }
        return { transferred, orphaned };
    }
    async anonymize(userId, db) {
        const rows = await db.expenseGroupMember.findMany({ where: { userId }, select: { id: true, groupId: true } });
        for (const row of rows) {
            const taken = new Set((await db.expenseGroupMember.findMany({
                where: { groupId: row.groupId, id: { not: row.id } },
                select: { nameKey: true },
            })).map((m) => m.nameKey));
            let n = 1;
            const nextName = () => (n === 1 ? exports.FORMER_MEMBER_NAME : `${exports.FORMER_MEMBER_NAME} ${n}`);
            while (taken.has(nameKeyOf(nextName())))
                n++;
            const name = nextName();
            await db.expenseGroupMember.update({
                where: { id: row.id },
                data: {
                    displayName: name,
                    nameKey: nameKeyOf(name),
                    paymentMethod: null,
                    paymentHandle: null,
                    claimTokenHash: null,
                    claimedAt: null,
                },
            });
            await db.groupMemberEvent.updateMany({
                where: { groupId: row.groupId, subjectMemberId: row.id },
                data: { subjectName: name },
            });
        }
    }
};
exports.GroupOwnershipService = GroupOwnershipService;
exports.GroupOwnershipService = GroupOwnershipService = GroupOwnershipService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], GroupOwnershipService);
//# sourceMappingURL=group-ownership.service.js.map