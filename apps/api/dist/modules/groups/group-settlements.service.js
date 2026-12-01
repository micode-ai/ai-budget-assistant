"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupSettlementsService = void 0;
const common_1 = require("@nestjs/common");
const group_ledger_1 = require("./group-ledger");
const group_util_1 = require("./group-util");
class GroupSettlementsService {
    constructor(prisma, groups) {
        this.prisma = prisma;
        this.groups = groups;
    }
    async create(groupId, memberId, dto) {
        const actor = await this.groups.resolveActor(groupId, memberId);
        const dup = await this.prisma.groupSettlement.findFirst({
            where: { groupId, clientRequestId: dto.clientRequestId },
            select: { id: true },
        });
        if (dup)
            return this.groups.getDetail(groupId, actor.id);
        if (dto.fromMemberId === dto.toMemberId)
            throw new common_1.BadRequestException('from and to must differ');
        if (actor.id !== dto.fromMemberId && actor.id !== dto.toMemberId) {
            throw new common_1.ForbiddenException('You can only settle a transfer you are part of');
        }
        await this.groups.assertLiveMembers(groupId, [dto.fromMemberId, dto.toMemberId]);
        const group = await this.prisma.expenseGroup.findUnique({
            where: { id: groupId },
            select: { ledgerVersion: true },
        });
        if (!group)
            throw new common_1.NotFoundException('Group not found');
        if (group.ledgerVersion !== dto.ledgerVersion) {
            throw new common_1.ConflictException({ code: 'LEDGER_CHANGED', message: 'Balances changed, refresh and retry' });
        }
        const { ledger } = await this.groups.loadState(groupId);
        const check = (0, group_ledger_1.validateSettlement)(dto, ledger.balances);
        if (!check.ok) {
            throw new common_1.BadRequestException({
                code: 'SETTLEMENT_EXCEEDS_BALANCE',
                reason: check.reason,
                message: 'That payment is larger than what is owed between these two members',
            });
        }
        try {
            await this.prisma.$transaction(async (tx) => {
                const cas = await tx.expenseGroup.updateMany({
                    where: { id: groupId, ledgerVersion: dto.ledgerVersion },
                    data: { ledgerVersion: { increment: 1 } },
                });
                if (cas.count === 0) {
                    throw new common_1.ConflictException({ code: 'LEDGER_CHANGED', message: 'Balances changed, refresh and retry' });
                }
                const locked = await tx.expenseGroup.findUnique({ where: { id: groupId }, select: { status: true } });
                if (!locked || locked.status !== 'active') {
                    throw new common_1.ForbiddenException({ code: 'GROUP_ARCHIVED', message: 'This group is archived and read-only' });
                }
                await this.groups.assertLiveMembers(groupId, [dto.fromMemberId, dto.toMemberId], tx);
                await tx.groupSettlement.create({
                    data: {
                        groupId,
                        fromMemberId: dto.fromMemberId,
                        toMemberId: dto.toMemberId,
                        amount: check.amount,
                        method: dto.method ?? null,
                        recordedByMemberId: actor.id,
                        clientRequestId: dto.clientRequestId,
                    },
                });
            });
        }
        catch (e) {
            if ((0, group_util_1.isP2002)(e))
                return this.groups.getDetail(groupId, actor.id);
            throw e;
        }
        this.groups.notifyActivity(groupId, actor.id);
        this.groups.afterLedgerWrite(groupId);
        return this.groups.getDetail(groupId, actor.id);
    }
    async void(groupId, memberId, settlementId) {
        const actor = await this.groups.resolveActor(groupId, memberId);
        const s = await this.prisma.groupSettlement.findFirst({
            where: { id: settlementId, groupId, voidedAt: null },
            select: { id: true, recordedByMemberId: true, toMemberId: true },
        });
        if (!s)
            throw new common_1.NotFoundException('Settlement not found');
        if (!actor.isOwner && s.recordedByMemberId !== actor.id && s.toMemberId !== actor.id) {
            throw new common_1.ForbiddenException('Only the recorder, the receiver or the owner can void this payment');
        }
        await this.prisma.$transaction(async (tx) => {
            await this.groups.lockGroup(tx, groupId);
            await tx.groupSettlement.update({
                where: { id: s.id },
                data: { voidedAt: new Date(), voidedByMemberId: actor.id },
            });
        });
        this.groups.afterLedgerWrite(groupId);
        return this.groups.getDetail(groupId, actor.id);
    }
}
exports.GroupSettlementsService = GroupSettlementsService;
//# sourceMappingURL=group-settlements.service.js.map