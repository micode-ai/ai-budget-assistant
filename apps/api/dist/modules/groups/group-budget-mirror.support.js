"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBudgetMirrorSupport = void 0;
const common_1 = require("@nestjs/common");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const expense_cache_util_1 = require("../expenses/expense-cache.util");
const group_budget_mirror_1 = require("./group-budget-mirror");
const group_budget_mirror_shared_1 = require("./group-budget-mirror.shared");
class GroupBudgetMirrorSupport {
    constructor(prisma, cache, logger) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = logger;
    }
    async checkAccount(userId, accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: {
                id: true,
                isActive: true,
                encryptionTier: true,
                currencyCode: true,
                type: true,
                tripStatus: true,
                members: { where: { userId }, select: { role: true } },
            },
        });
        if (!account || !account.members?.length || account.isActive === false)
            return { ok: false, reason: 'account_unavailable' };
        if (account.members[0].role === 'viewer')
            return { ok: false, reason: 'viewer' };
        if ((account.encryptionTier ?? 0) >= 1)
            return { ok: false, reason: 'encrypted' };
        if (account.type === 'trip' && account.tripStatus === 'archived')
            return { ok: false, reason: 'archived' };
        return {
            ok: true,
            account: { id: account.id, currencyCode: account.currencyCode, type: account.type, role: account.members[0].role },
        };
    }
    refuse(reason) {
        if (reason === 'account_unavailable') {
            throw new common_1.NotFoundException({ code: 'ACCOUNT_NOT_FOUND', message: 'Account not found' });
        }
        if (reason === 'viewer') {
            throw new common_1.ForbiddenException({ code: 'MIRROR_ACCOUNT_READ_ONLY', message: 'You can only view that account' });
        }
        if (reason === 'encrypted') {
            throw new common_1.ForbiddenException({
                code: 'MIRROR_ACCOUNT_ENCRYPTED',
                message: 'An end-to-end encrypted account cannot receive group shares',
            });
        }
        throw new common_1.ForbiddenException({ code: 'MIRROR_ACCOUNT_ARCHIVED', message: 'That account is archived' });
    }
    async mirrorMember(memberId) {
        const m = await this.prisma.expenseGroupMember.findFirst({
            where: {
                id: memberId,
                removedAt: null,
                userId: { not: null },
                budgetMirrorFrom: { not: null },
                budgetAccountId: { not: null },
            },
            select: {
                id: true,
                groupId: true,
                userId: true,
                budgetMirrorFrom: true,
                budgetAccountId: true,
                budgetCategoryId: true,
                group: { select: { id: true, name: true, currencyCode: true } },
            },
        });
        return m ?? null;
    }
    bustCaches(accountId) {
        void (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cache, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupBudgetMirrorService.invalidateExpenseChatCache'));
    }
    async loadLegs(m) {
        const from = m.budgetMirrorFrom;
        const [expenses, settlements, members] = await Promise.all([
            this.prisma.groupExpense.findMany({
                where: { groupId: m.groupId, deletedAt: null, date: { gte: from } },
                select: {
                    id: true,
                    description: true,
                    date: true,
                    amount: true,
                    originalAmount: true,
                    originalCurrency: true,
                    paidByMemberId: true,
                    createdByMemberId: true,
                    shares: { where: { memberId: m.id }, select: { shareAmount: true } },
                },
            }),
            this.prisma.groupSettlement.findMany({
                where: {
                    groupId: m.groupId,
                    voidedAt: null,
                    createdAt: { gte: from },
                    OR: [{ fromMemberId: m.id }, { toMemberId: m.id }],
                },
                select: { id: true, fromMemberId: true, toMemberId: true, amount: true, createdAt: true, recordedByMemberId: true },
            }),
            this.prisma.expenseGroupMember.findMany({ where: { groupId: m.groupId }, select: { id: true, displayName: true } }),
        ]);
        const names = new Map((members ?? []).map((x) => [x.id, x.displayName]));
        const legs = [];
        const labels = new Map();
        for (const e of expenses ?? []) {
            if (e.paidByMemberId !== m.id)
                continue;
            const key = (0, group_budget_mirror_1.legKeyOf)('payer_expense', e.id);
            legs.push({
                key,
                kind: 'payer_expense',
                refId: e.id,
                amount: Number(e.originalAmount ?? e.amount),
                currencyCode: e.originalCurrency ?? m.group.currencyCode,
                date: new Date(e.date),
                authoredByMe: e.createdByMemberId === m.id,
                addedByName: names.get(e.createdByMemberId) ?? null,
            });
            labels.set(key, e.description);
        }
        for (const s of settlements ?? []) {
            const kind = s.fromMemberId === m.id ? 'settlement_out' : 'settlement_in';
            const key = (0, group_budget_mirror_1.legKeyOf)(kind, s.id);
            legs.push({
                key,
                kind,
                refId: s.id,
                amount: Number(s.amount),
                currencyCode: m.group.currencyCode,
                date: new Date(s.createdAt),
                authoredByMe: s.recordedByMemberId === m.id,
                addedByName: names.get(s.recordedByMemberId) ?? null,
            });
            labels.set(key, names.get(kind === 'settlement_out' ? s.toMemberId : s.fromMemberId) ?? '');
        }
        return {
            legs,
            labels,
            expenses: (expenses ?? []).map((e) => ({
                id: e.id,
                description: e.description,
                date: new Date(e.date),
                share: Number(e.shares?.[0]?.shareAmount ?? 0),
                addedByMe: e.createdByMemberId === m.id,
                addedByName: names.get(e.createdByMemberId) ?? null,
            })),
        };
    }
    async writableMirror(groupId, memberId, userId) {
        const m = await this.mirrorMember(memberId);
        if (!m || m.groupId !== groupId || m.userId !== userId) {
            throw new common_1.ConflictException({ code: 'MIRROR_OFF', message: 'Count my share in my budget is off for this group' });
        }
        const elig = await this.checkAccount(userId, m.budgetAccountId);
        if (!elig.ok)
            this.refuse(elig.reason);
        return m;
    }
    async viewOf(groupId, memberId, userId) {
        const row = await this.prisma.expenseGroupMember.findFirst({
            where: { id: memberId, groupId, userId, removedAt: null },
            select: { budgetMirrorFrom: true, budgetAccountId: true, budgetCategoryId: true },
        });
        if (!row)
            throw new common_1.NotFoundException('Group not found');
        if (!row.budgetMirrorFrom || !row.budgetAccountId) {
            return { status: 'off', pausedReason: null, accountId: null, categoryId: null, from: null, shareRowCount: 0 };
        }
        const [elig, shareRowCount] = await Promise.all([
            this.checkAccount(userId, row.budgetAccountId),
            this.prisma.expense.count({ where: { groupMemberId: memberId, accountId: row.budgetAccountId, isDeleted: false } }),
        ]);
        return {
            status: elig.ok ? 'active' : 'paused',
            pausedReason: elig.ok ? null : elig.reason,
            accountId: row.budgetAccountId,
            categoryId: row.budgetCategoryId ?? null,
            from: (0, group_budget_mirror_shared_1.iso)(row.budgetMirrorFrom),
            shareRowCount: shareRowCount ?? 0,
        };
    }
}
exports.GroupBudgetMirrorSupport = GroupBudgetMirrorSupport;
//# sourceMappingURL=group-budget-mirror.support.js.map