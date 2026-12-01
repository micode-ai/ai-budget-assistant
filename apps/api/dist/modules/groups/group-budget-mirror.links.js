"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBudgetMirrorCashLinks = void 0;
const common_1 = require("@nestjs/common");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const ni18n = require("../notifications/notification-i18n");
const group_budget_mirror_1 = require("./group-budget-mirror");
const group_budget_mirror_shared_1 = require("./group-budget-mirror.shared");
class GroupBudgetMirrorCashLinks {
    constructor(prisma, cache, support, logger, notifications) {
        this.prisma = prisma;
        this.cache = cache;
        this.support = support;
        this.logger = logger;
        this.notifications = notifications;
    }
    async syncCashLinks(m, account, legs) {
        let changed = false;
        const legMap = new Map(legs.map((l) => [l.key, l]));
        const links = await this.prisma.groupCashLink.findMany({
            where: { memberId: m.id },
            select: {
                id: true,
                legKey: true,
                expenseId: true,
                incomeId: true,
                expense: { select: { isDeleted: true, accountId: true } },
                income: { select: { isDeleted: true, accountId: true } },
            },
        });
        const linked = new Set();
        for (const link of links ?? []) {
            const row = link.expense ?? link.income;
            const stale = !legMap.has(link.legKey) || !row || row.isDeleted || row.accountId !== account.id;
            if (!stale) {
                linked.add(link.legKey);
                continue;
            }
            await this.prisma.$transaction(async (tx) => {
                await tx.groupCashLink.deleteMany({ where: { id: link.id } });
                if (link.expenseId) {
                    await tx.expense.updateMany({
                        where: { id: link.expenseId, accountId: account.id, isSplitReceivable: true, ...group_budget_mirror_shared_1.NOT_A_LIVE_RECEIPT_SPLIT },
                        data: { isSplitReceivable: false, syncVersion: { increment: 1 } },
                    });
                }
                if (link.incomeId) {
                    await tx.income.updateMany({
                        where: { id: link.incomeId, accountId: account.id, isSplitReceivable: true },
                        data: { isSplitReceivable: false, syncVersion: { increment: 1 } },
                    });
                }
            });
            changed = true;
        }
        const unlinked = legs.filter((l) => !linked.has(l.key));
        const openSuggestions = await this.prisma.groupCashSuggestion.findMany({
            where: { memberId: m.id, status: 'open' },
            select: { id: true, legKey: true, candidateKey: true },
        });
        if (!unlinked.length) {
            if (openSuggestions?.length) {
                await this.prisma.groupCashSuggestion.deleteMany({ where: { memberId: m.id, status: 'open' } });
            }
            return changed;
        }
        const candidates = await this.loadCandidates(m, account.id, unlinked);
        const rejected = await this.prisma.groupCashSuggestion.findMany({
            where: { memberId: m.id, status: 'rejected' },
            select: { legKey: true, candidateKey: true },
        });
        const plan = (0, group_budget_mirror_1.planCashLinks)(unlinked, candidates, new Set((rejected ?? []).map((r) => (0, group_budget_mirror_1.pairKeyOf)(r.legKey, r.candidateKey))));
        const autoLegs = new Set();
        for (const { leg, candidate } of plan.auto) {
            try {
                await this.linkPair(m, account.id, leg, candidate, 'auto');
                autoLegs.add(leg.key);
                changed = true;
            }
            catch (e) {
                this.logger.debug(`auto-link skipped for ${leg.key}: ${e.message}`);
            }
        }
        const wanted = plan.suggestions.filter((s) => !autoLegs.has(s.leg.key));
        const wantedKeys = new Set(wanted.map((s) => (0, group_budget_mirror_1.pairKeyOf)(s.leg.key, s.candidate.key)));
        const staleIds = (openSuggestions ?? [])
            .filter((s) => !wantedKeys.has((0, group_budget_mirror_1.pairKeyOf)(s.legKey, s.candidateKey)))
            .map((s) => s.id);
        if (staleIds.length)
            await this.prisma.groupCashSuggestion.deleteMany({ where: { id: { in: staleIds } } });
        const have = new Set((openSuggestions ?? []).map((s) => (0, group_budget_mirror_1.pairKeyOf)(s.legKey, s.candidateKey)));
        const toCreate = wanted.filter((s) => !have.has((0, group_budget_mirror_1.pairKeyOf)(s.leg.key, s.candidate.key)));
        if (toCreate.length) {
            await this.prisma.groupCashSuggestion.createMany({
                data: toCreate.map(({ leg, candidate }) => ({
                    memberId: m.id,
                    kind: leg.kind,
                    legKey: leg.key,
                    ...this.legRef(leg),
                    candidateKey: candidate.key,
                    ...(candidate.side === 'expense' ? { expenseId: candidate.id } : { incomeId: candidate.id }),
                    status: 'open',
                })),
                skipDuplicates: true,
            });
            if (toCreate.some((t) => !t.leg.authoredByMe))
                this.notifyForeignSuggestion(m);
        }
        return changed;
    }
    notifyForeignSuggestion(m) {
        const notifications = this.notifications;
        if (!notifications)
            return;
        void (async () => {
            if (!(await this.cache.setIfAbsent(`grp:sugg:${m.groupId}:${m.userId}`, group_budget_mirror_shared_1.SUGGESTION_PUSH_COALESCE_SECONDS)))
                return;
            await notifications.sendToUser(m.userId, (lang) => ni18n.groupActivityTitle(lang, m.group.name), (lang) => ni18n.groupActivityBody(lang), { groupId: m.groupId }, 'group_activity');
        })().catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupBudgetMirrorService.notifyForeignSuggestion'));
    }
    legRef(leg) {
        return leg.kind === 'payer_expense' ? { groupExpenseId: leg.refId } : { settlementId: leg.refId };
    }
    async loadCandidates(m, accountId, legs) {
        const span = (side) => {
            const mine = legs.filter((l) => (0, group_budget_mirror_1.legSide)(l.kind) === side);
            if (!mine.length)
                return null;
            const t = mine.map((l) => l.date.getTime());
            return {
                currencies: [...new Set(mine.map((l) => l.currencyCode))],
                gte: new Date(Math.min(...t) - group_budget_mirror_1.MIRROR_SUGGEST_DAYS * group_budget_mirror_shared_1.DAY_MS),
                lte: new Date(Math.max(...t) + group_budget_mirror_1.MIRROR_SUGGEST_DAYS * group_budget_mirror_shared_1.DAY_MS),
            };
        };
        const ex = span('expense');
        const inc = span('income');
        const select = { id: true, amount: true, currencyCode: true, date: true };
        const [expenses, incomes] = await Promise.all([
            ex
                ? this.prisma.expense.findMany({
                    where: {
                        accountId,
                        userId: m.userId,
                        ...group_budget_mirror_shared_1.LINKABLE_EXPENSE,
                        currencyCode: { in: ex.currencies },
                        date: { gte: ex.gte, lte: ex.lte },
                    },
                    select,
                    orderBy: group_budget_mirror_shared_1.CANDIDATE_ORDER,
                    take: group_budget_mirror_shared_1.MAX_CANDIDATES,
                })
                : Promise.resolve([]),
            inc
                ? this.prisma.income.findMany({
                    where: {
                        accountId,
                        userId: m.userId,
                        ...group_budget_mirror_shared_1.LINKABLE_INCOME,
                        currencyCode: { in: inc.currencies },
                        date: { gte: inc.gte, lte: inc.lte },
                    },
                    select,
                    orderBy: group_budget_mirror_shared_1.CANDIDATE_ORDER,
                    take: group_budget_mirror_shared_1.MAX_CANDIDATES,
                })
                : Promise.resolve([]),
        ]);
        const toCandidate = (side) => (r) => ({
            key: (0, group_budget_mirror_1.candidateKeyOf)(side, r.id),
            side,
            id: r.id,
            amount: Number(r.amount),
            currencyCode: r.currencyCode,
            date: new Date(r.date),
        });
        return [...(expenses ?? []).map(toCandidate('expense')), ...(incomes ?? []).map(toCandidate('income'))];
    }
    async linkPair(m, accountId, leg, candidate, origin) {
        if (origin === 'auto' && !leg.authoredByMe) {
            throw new common_1.ConflictException({ code: 'LEG_NOT_AUTHORED', message: 'Only a suggestion for a payment someone else added' });
        }
        await this.prisma.$transaction(async (tx) => {
            const flagged = candidate.side === 'expense'
                ? await tx.expense.updateMany({
                    where: { id: candidate.id, accountId, userId: m.userId, ...group_budget_mirror_shared_1.LINKABLE_EXPENSE },
                    data: { isSplitReceivable: true, syncVersion: { increment: 1 } },
                })
                : await tx.income.updateMany({
                    where: { id: candidate.id, accountId, userId: m.userId, ...group_budget_mirror_shared_1.LINKABLE_INCOME },
                    data: { isSplitReceivable: true, syncVersion: { increment: 1 } },
                });
            if (flagged.count !== 1) {
                throw new common_1.ConflictException({ code: 'ROW_NOT_LINKABLE', message: 'That transaction cannot be linked' });
            }
            await tx.groupCashLink.create({
                data: {
                    memberId: m.id,
                    kind: leg.kind,
                    legKey: leg.key,
                    ...this.legRef(leg),
                    ...(candidate.side === 'expense' ? { expenseId: candidate.id } : { incomeId: candidate.id }),
                    origin,
                },
            });
            await tx.groupCashSuggestion.deleteMany({
                where: { memberId: m.id, status: 'open', OR: [{ legKey: leg.key }, { candidateKey: candidate.key }] },
            });
        });
    }
    async getLinks(groupId, memberId, userId) {
        const mirror = await this.support.viewOf(groupId, memberId, userId);
        const m = await this.support.mirrorMember(memberId);
        if (!m || m.groupId !== groupId || m.userId !== userId)
            return { mirror, links: [], suggestions: [], unlinked: [] };
        if (mirror.status !== 'active')
            return { mirror, links: [], suggestions: [], unlinked: [], shareRows: [] };
        const { legs, labels, expenses: groupExpenses } = await this.support.loadLegs(m);
        const legView = (l) => ({
            kind: l.kind,
            groupExpenseId: l.kind === 'payer_expense' ? l.refId : null,
            settlementId: l.kind === 'payer_expense' ? null : l.refId,
            label: labels.get(l.key) ?? '',
            amount: l.amount,
            currencyCode: l.currencyCode,
            date: (0, group_budget_mirror_shared_1.iso)(l.date),
            addedByOther: !l.authoredByMe,
            addedByName: l.authoredByMe ? null : l.addedByName ?? null,
        });
        const legMap = new Map(legs.map((l) => [l.key, l]));
        const rowSelect = { id: true, amount: true, currencyCode: true, date: true, description: true, isDeleted: true, accountId: true };
        const [links, suggestions] = await Promise.all([
            this.prisma.groupCashLink.findMany({
                where: { memberId: m.id },
                select: {
                    id: true,
                    legKey: true,
                    origin: true,
                    expense: { select: { ...rowSelect, merchant: true, source: true } },
                    income: { select: { ...rowSelect, source: true } },
                },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.groupCashSuggestion.findMany({
                where: { memberId: m.id, status: 'open' },
                select: {
                    id: true,
                    legKey: true,
                    expense: { select: { ...rowSelect, merchant: true, source: true, isSplitReceivable: true } },
                    income: { select: { ...rowSelect, source: true, isSplitReceivable: true } },
                },
                orderBy: { createdAt: 'asc' },
            }),
        ]);
        const personal = (e, i) => {
            const r = e ?? i;
            if (!r || r.isDeleted || r.accountId !== m.budgetAccountId)
                return null;
            return {
                expenseId: e ? e.id : null,
                incomeId: e ? null : i.id,
                amount: Number(r.amount),
                currencyCode: r.currencyCode,
                date: (0, group_budget_mirror_shared_1.iso)(r.date),
                description: r.description ?? null,
                merchant: e ? e.merchant ?? null : null,
                source: r.source,
            };
        };
        const linkViews = [];
        const linked = new Set();
        for (const l of links ?? []) {
            const leg = legMap.get(l.legKey);
            const p = personal(l.expense, l.income);
            if (!leg || !p)
                continue;
            linked.add(l.legKey);
            linkViews.push({ id: l.id, origin: l.origin, leg: legView(leg), personal: p });
        }
        const suggestionViews = [];
        for (const s of suggestions ?? []) {
            const leg = legMap.get(s.legKey);
            const p = personal(s.expense, s.income);
            if (!leg || !p || linked.has(s.legKey) || (s.expense ?? s.income)?.isSplitReceivable)
                continue;
            suggestionViews.push({ id: s.id, leg: legView(leg), personal: p });
        }
        const foreign = new Map(groupExpenses.filter((e) => !e.addedByMe).map((e) => [e.id, e]));
        let shareRows = [];
        if (foreign.size) {
            const rows = await this.prisma.expense.findMany({
                where: { groupMemberId: m.id, accountId: m.budgetAccountId, isDeleted: false, groupExpenseId: { in: [...foreign.keys()] } },
                select: { id: true, groupExpenseId: true, amount: true, currencyCode: true },
            });
            shareRows = (rows ?? []).map((r) => ({
                expenseId: r.id,
                groupExpenseId: r.groupExpenseId,
                amount: Number(r.amount),
                currencyCode: r.currencyCode,
                addedByOther: true,
                addedByName: foreign.get(r.groupExpenseId)?.addedByName ?? null,
            }));
        }
        return {
            mirror,
            links: linkViews,
            suggestions: suggestionViews,
            unlinked: legs.filter((l) => !linked.has(l.key)).map(legView),
            shareRows,
        };
    }
    async createLink(groupId, memberId, userId, dto) {
        const m = await this.support.writableMirror(groupId, memberId, userId);
        const refId = dto.kind === 'payer_expense' ? dto.groupExpenseId : dto.settlementId;
        const side = (0, group_budget_mirror_1.legSide)(dto.kind);
        const rowId = side === 'expense' ? dto.expenseId : dto.incomeId;
        const wrongShape = !refId ||
            !rowId ||
            (dto.kind === 'payer_expense' ? dto.settlementId : dto.groupExpenseId) !== undefined ||
            (side === 'expense' ? dto.incomeId : dto.expenseId) !== undefined;
        if (wrongShape)
            throw new common_1.BadRequestException({ code: 'LINK_INVALID', message: 'That link does not fit this kind of payment' });
        await this.linkByHand(m, (0, group_budget_mirror_1.legKeyOf)(dto.kind, refId), { side, id: rowId });
        return this.getLinks(groupId, memberId, userId);
    }
    async acceptSuggestion(groupId, memberId, userId, suggestionId) {
        const m = await this.support.writableMirror(groupId, memberId, userId);
        const s = await this.prisma.groupCashSuggestion.findFirst({
            where: { id: suggestionId, memberId: m.id, status: 'open' },
            select: { legKey: true, expenseId: true, incomeId: true },
        });
        if (!s)
            throw new common_1.NotFoundException({ code: 'SUGGESTION_NOT_FOUND', message: 'Suggestion not found' });
        await this.linkByHand(m, s.legKey, s.expenseId ? { side: 'expense', id: s.expenseId } : { side: 'income', id: s.incomeId });
        return this.getLinks(groupId, memberId, userId);
    }
    async rejectSuggestion(groupId, memberId, userId, suggestionId) {
        const m = await this.support.mirrorMember(memberId);
        if (!m || m.groupId !== groupId || m.userId !== userId) {
            throw new common_1.ConflictException({ code: 'MIRROR_OFF', message: 'Count my share in my budget is off for this group' });
        }
        const r = await this.prisma.groupCashSuggestion.updateMany({
            where: { id: suggestionId, memberId: m.id, status: 'open' },
            data: { status: 'rejected' },
        });
        if (r.count !== 1)
            throw new common_1.NotFoundException({ code: 'SUGGESTION_NOT_FOUND', message: 'Suggestion not found' });
        return this.getLinks(groupId, memberId, userId);
    }
    async unlink(groupId, memberId, userId, linkId) {
        const m = await this.support.writableMirror(groupId, memberId, userId);
        const link = await this.prisma.groupCashLink.findFirst({
            where: { id: linkId, memberId: m.id },
            select: { id: true, kind: true, legKey: true, groupExpenseId: true, settlementId: true, expenseId: true, incomeId: true },
        });
        if (!link)
            throw new common_1.NotFoundException({ code: 'LINK_NOT_FOUND', message: 'Link not found' });
        const candidateKey = link.expenseId ? (0, group_budget_mirror_1.candidateKeyOf)('expense', link.expenseId) : (0, group_budget_mirror_1.candidateKeyOf)('income', link.incomeId);
        await this.prisma.$transaction(async (tx) => {
            await tx.groupCashLink.deleteMany({ where: { id: link.id } });
            if (link.expenseId) {
                await tx.expense.updateMany({
                    where: { id: link.expenseId, accountId: m.budgetAccountId, userId, isSplitReceivable: true, ...group_budget_mirror_shared_1.NOT_A_LIVE_RECEIPT_SPLIT },
                    data: { isSplitReceivable: false, syncVersion: { increment: 1 } },
                });
            }
            else if (link.incomeId) {
                await tx.income.updateMany({
                    where: { id: link.incomeId, accountId: m.budgetAccountId, userId, isSplitReceivable: true },
                    data: { isSplitReceivable: false, syncVersion: { increment: 1 } },
                });
            }
            await tx.groupCashSuggestion.upsert({
                where: { memberId_legKey_candidateKey: { memberId: m.id, legKey: link.legKey, candidateKey } },
                create: {
                    memberId: m.id,
                    kind: link.kind,
                    legKey: link.legKey,
                    groupExpenseId: link.groupExpenseId,
                    settlementId: link.settlementId,
                    candidateKey,
                    expenseId: link.expenseId,
                    incomeId: link.incomeId,
                    status: 'rejected',
                },
                update: { status: 'rejected' },
            });
        });
        this.support.bustCaches(m.budgetAccountId);
        return this.getLinks(groupId, memberId, userId);
    }
    async linkByHand(m, legKey, row) {
        const { legs } = await this.support.loadLegs(m);
        const leg = legs.find((l) => l.key === legKey);
        if (!leg || (0, group_budget_mirror_1.legSide)(leg.kind) !== row.side)
            throw new common_1.NotFoundException({ code: 'LEG_NOT_FOUND', message: 'Payment not found' });
        const taken = await this.prisma.groupCashLink.findFirst({ where: { memberId: m.id, legKey }, select: { id: true } });
        if (taken)
            throw new common_1.ConflictException({ code: 'LEG_ALREADY_LINKED', message: 'That payment is already linked' });
        const found = row.side === 'expense'
            ? await this.prisma.expense.findFirst({ where: { id: row.id, userId: m.userId, accountId: m.budgetAccountId, isDeleted: false }, select: { id: true } })
            : await this.prisma.income.findFirst({ where: { id: row.id, userId: m.userId, accountId: m.budgetAccountId, isDeleted: false }, select: { id: true } });
        if (!found)
            throw new common_1.NotFoundException({ code: 'ROW_NOT_FOUND', message: 'Transaction not found' });
        const candidateKey = (0, group_budget_mirror_1.candidateKeyOf)(row.side, row.id);
        await this.linkPair(m, m.budgetAccountId, leg, { side: row.side, id: row.id, key: candidateKey }, 'user');
        await this.prisma.groupCashSuggestion.deleteMany({ where: { memberId: m.id, legKey, candidateKey } });
        this.support.bustCaches(m.budgetAccountId);
    }
}
exports.GroupBudgetMirrorCashLinks = GroupBudgetMirrorCashLinks;
//# sourceMappingURL=group-budget-mirror.links.js.map