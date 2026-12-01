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
var GroupMergeService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupMergeService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const group_ledger_1 = require("./group-ledger");
const group_budget_mirror_service_1 = require("./group-budget-mirror.service");
const group_merge_1 = require("./group-merge");
const num = (v) => Number(v);
const numOrNull = (v) => (v === null || v === undefined ? null : Number(v));
let GroupMergeService = GroupMergeService_1 = class GroupMergeService {
    constructor(prisma, mirror) {
        this.prisma = prisma;
        this.mirror = mirror;
        this.logger = new common_1.Logger(GroupMergeService_1.name);
    }
    merge(groupId, actorMemberId, memberId, intoMemberId) {
        return this.afterCommit(groupId, this.run(groupId, actorMemberId, memberId, intoMemberId, { kind: 'app' }));
    }
    async afterCommit(groupId, merged) {
        const out = await merged;
        this.mirror?.afterLedgerWrite(groupId);
        return out;
    }
    mergeViaLinkCode(groupId, callerMemberId, guestMemberId, claimTokenHash) {
        return this.afterCommit(groupId, this.run(groupId, callerMemberId, guestMemberId, callerMemberId, {
            kind: 'link',
            guestMemberId,
            claimTokenHash,
        }));
    }
    async ledgerNet(db, groupId) {
        const [members, expenses, settlements] = await Promise.all([
            db.expenseGroupMember.findMany({ where: { groupId, removedAt: null }, select: { id: true } }),
            db.groupExpense.findMany({
                where: { groupId, deletedAt: null },
                select: { id: true, paidByMemberId: true, amount: true, shares: { select: { memberId: true, shareAmount: true } } },
            }),
            db.groupSettlement.findMany({
                where: { groupId, voidedAt: null },
                select: { id: true, fromMemberId: true, toMemberId: true, amount: true },
            }),
        ]);
        const ledger = (0, group_ledger_1.computeGroupLedger)(members.map((m) => ({ id: m.id })), expenses.map((e) => ({
            id: e.id,
            paidByMemberId: e.paidByMemberId,
            amount: num(e.amount),
            shares: (e.shares ?? []).map((s) => ({ memberId: s.memberId, shareAmount: num(s.shareAmount) })),
        })), settlements.map((s) => ({ id: s.id, fromMemberId: s.fromMemberId, toMemberId: s.toMemberId, amount: num(s.amount) })));
        return new Map(ledger.balances.map((b) => [b.memberId, b.netAmount]));
    }
    async run(groupId, actorMemberId, aId, bId, mode) {
        const gone = () => new common_1.GoneException({ code: 'LINK_CODE_INVALID', message: 'This link code is invalid or has expired' });
        if (aId === bId) {
            throw new common_1.BadRequestException({ code: 'MERGE_SAME_MEMBER', message: 'Pick two different members' });
        }
        return this.prisma.$transaction(async (tx) => {
            const group = await tx.expenseGroup.update({
                where: { id: groupId },
                data: { ledgerVersion: { increment: 1 } },
                select: { id: true, ownerUserId: true, status: true },
            });
            if (group.status !== 'active') {
                throw new common_1.ForbiddenException({ code: 'GROUP_ARCHIVED', message: 'This group is archived and read-only' });
            }
            const rows = await tx.expenseGroupMember.findMany({
                where: { id: { in: [...new Set([aId, bId, actorMemberId])] }, groupId, removedAt: null },
                select: { id: true, userId: true, claimTokenHash: true, displayName: true },
            });
            const byId = new Map(rows.map((r) => [r.id, r]));
            const actorRow = byId.get(actorMemberId);
            const a = byId.get(aId);
            const b = byId.get(bId);
            if (!actorRow)
                throw new common_1.NotFoundException('Group not found');
            if (!a || !b) {
                if (mode.kind === 'link')
                    throw gone();
                throw new common_1.NotFoundException('Member not found');
            }
            const pair = (0, group_merge_1.normaliseMergePair)(a, b);
            if (!pair.ok) {
                if (pair.reason === 'same_member') {
                    throw new common_1.BadRequestException({ code: 'MERGE_SAME_MEMBER', message: 'Pick two different members' });
                }
                throw new common_1.ConflictException({ code: 'BOTH_APP_USERS', message: 'Two members who both use the app cannot be merged' });
            }
            const from = pair.from;
            const into = pair.into;
            if (mode.kind === 'link') {
                if (from.id !== mode.guestMemberId || into.id !== actorMemberId || from.claimTokenHash !== mode.claimTokenHash) {
                    throw gone();
                }
            }
            else {
                const isOwner = !!actorRow.userId && actorRow.userId === group.ownerUserId;
                if (!(0, group_merge_1.mergeConsent)({ id: actorRow.id, isOwner }, from, into)) {
                    throw new common_1.ForbiddenException({
                        code: 'MERGE_NOT_ALLOWED',
                        message: 'Only the person who keeps the merged balance can merge these members',
                    });
                }
            }
            const before = await this.ledgerNet(tx, groupId);
            const fromShares = await tx.groupExpenseShare.findMany({
                where: { memberId: from.id },
                select: { groupExpenseId: true },
            });
            const expenseIds = [...new Set(fromShares.map((s) => s.groupExpenseId))];
            const expenses = expenseIds.length
                ? await tx.groupExpense.findMany({
                    where: { groupId, id: { in: expenseIds } },
                    select: { id: true, splitType: true, shares: { select: { id: true, memberId: true, shareValue: true, shareAmount: true } } },
                })
                : [];
            const fromClaims = await tx.groupItemClaim.findMany({
                where: { memberId: from.id },
                select: { itemId: true },
            });
            const itemIds = [...new Set(fromClaims.map((c) => c.itemId))];
            const claims = itemIds.length
                ? await tx.groupItemClaim.findMany({
                    where: { itemId: { in: itemIds } },
                    select: { id: true, itemId: true, memberId: true, shareBp: true },
                })
                : [];
            const claimantIds = [...new Set(claims.map((c) => c.memberId))];
            const removedClaimants = claimantIds.length
                ? await tx.expenseGroupMember.findMany({
                    where: { groupId, id: { in: claimantIds }, removedAt: { not: null } },
                    select: { id: true },
                })
                : [];
            const settlements = await tx.groupSettlement.findMany({
                where: { groupId, OR: [{ fromMemberId: from.id }, { toMemberId: from.id }] },
                select: { id: true, fromMemberId: true, toMemberId: true, voidedAt: true },
            });
            const plan = (0, group_merge_1.planMemberMerge)({
                fromId: from.id,
                intoId: into.id,
                expenses: expenses.map((e) => ({
                    id: e.id,
                    splitType: e.splitType,
                    shares: (e.shares ?? []).map((s) => ({
                        id: s.id,
                        memberId: s.memberId,
                        shareValue: numOrNull(s.shareValue),
                        shareAmount: num(s.shareAmount),
                    })),
                })),
                claims: claims.map((c) => ({ id: c.id, itemId: c.itemId, memberId: c.memberId, shareBp: c.shareBp ?? null })),
                settlements,
                removedMemberIds: removedClaimants.map((m) => m.id),
            });
            for (const c of plan.shareCombines) {
                await tx.groupExpenseShare.deleteMany({ where: { id: c.deleteId, groupExpenseId: c.expenseId } });
                await tx.groupExpenseShare.update({
                    where: { id: c.keepId },
                    data: { shareAmount: c.shareAmount, shareValue: c.shareValue },
                });
            }
            for (const ch of plan.splitTypeChanges) {
                await tx.groupExpense.update({ where: { id: ch.expenseId }, data: { splitType: ch.splitType } });
                for (const v of ch.values)
                    await tx.groupExpenseShare.update({ where: { id: v.shareId }, data: { shareValue: v.value } });
            }
            if (plan.shareRepoints.length) {
                await tx.groupExpenseShare.updateMany({ where: { id: { in: plan.shareRepoints }, memberId: from.id }, data: { memberId: into.id } });
            }
            if (plan.claimDeletes.length) {
                await tx.groupItemClaim.deleteMany({ where: { id: { in: plan.claimDeletes }, memberId: from.id } });
            }
            for (const u of plan.claimUpdates)
                await tx.groupItemClaim.update({ where: { id: u.id }, data: { shareBp: u.shareBp } });
            if (plan.claimRepoints.length) {
                await tx.groupItemClaim.updateMany({ where: { id: { in: plan.claimRepoints }, memberId: from.id }, data: { memberId: into.id } });
            }
            const now = new Date();
            if (plan.settlementVoids.length) {
                await tx.groupSettlement.updateMany({
                    where: { id: { in: plan.settlementVoids }, groupId, voidedAt: null },
                    data: { voidedAt: now, voidedByMemberId: actorRow.id },
                });
            }
            await tx.groupExpense.updateMany({ where: { groupId, paidByMemberId: from.id }, data: { paidByMemberId: into.id } });
            await tx.groupExpense.updateMany({ where: { groupId, createdByMemberId: from.id }, data: { createdByMemberId: into.id } });
            await tx.groupExpense.updateMany({ where: { groupId, deletedByMemberId: from.id }, data: { deletedByMemberId: into.id } });
            await tx.groupSettlement.updateMany({ where: { groupId, fromMemberId: from.id }, data: { fromMemberId: into.id } });
            await tx.groupSettlement.updateMany({ where: { groupId, toMemberId: from.id }, data: { toMemberId: into.id } });
            await tx.groupSettlement.updateMany({ where: { groupId, recordedByMemberId: from.id }, data: { recordedByMemberId: into.id } });
            await tx.groupSettlement.updateMany({ where: { groupId, voidedByMemberId: from.id }, data: { voidedByMemberId: into.id } });
            const absorbed = await tx.expenseGroupMember.updateMany({
                where: {
                    id: from.id,
                    groupId,
                    userId: null,
                    removedAt: null,
                    ...(mode.kind === 'link' ? { claimTokenHash: mode.claimTokenHash } : {}),
                },
                data: {
                    removedAt: now,
                    claimTokenHash: null,
                    claimedAt: null,
                    paymentMethod: null,
                    paymentHandle: null,
                    mergedIntoMemberId: into.id,
                },
            });
            if (absorbed.count !== 1) {
                if (mode.kind === 'link')
                    throw gone();
                throw new common_1.ConflictException({ code: 'MERGE_CHANGED', message: 'That member just changed, refresh and retry' });
            }
            await this.mirror?.teardownMember(tx, from.id);
            const after = await this.ledgerNet(tx, groupId);
            const broken = (0, group_merge_1.checkMergeBalances)(before, after, from.id, into.id);
            if (broken.length) {
                this.logger.error(`Member merge broke the balance invariant in group ${groupId} (${from.id} -> ${into.id}); rolled back. Members: ${broken.join(', ')}`);
                throw new common_1.InternalServerErrorException({ code: 'MERGE_INVARIANT', message: 'The merge could not be completed' });
            }
            await tx.groupMemberEvent.create({
                data: {
                    groupId,
                    kind: 'member_merged',
                    actorMemberId: actorRow.id,
                    subjectMemberId: from.id,
                    targetMemberId: into.id,
                    subjectName: from.displayName,
                },
            });
            return { fromMemberId: from.id, intoMemberId: into.id };
        });
    }
};
exports.GroupMergeService = GroupMergeService;
exports.GroupMergeService = GroupMergeService = GroupMergeService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], GroupMergeService);
//# sourceMappingURL=group-merge.service.js.map