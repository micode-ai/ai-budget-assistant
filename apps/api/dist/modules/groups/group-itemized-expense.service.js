"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupItemizedExpenseService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const group_items_1 = require("./group-items");
const group_util_1 = require("./group-util");
class GroupItemizedExpenseService {
    constructor(prisma, groups, fx) {
        this.prisma = prisma;
        this.groups = groups;
        this.fx = fx;
    }
    linesRejected(reason) {
        return new common_1.BadRequestException({
            code: 'ITEMS_INVALID',
            reason,
            message: 'The line items do not fit the amount paid',
        });
    }
    async create(groupId, actorId, dto) {
        if (dto.splitType !== undefined || dto.shares !== undefined) {
            throw new common_1.BadRequestException({ code: 'EXPENSE_ITEMIZED', message: 'An itemised expense is split by its claims' });
        }
        const items = dto.items;
        if (items.some((i) => i.id !== undefined))
            throw new common_1.BadRequestException('New lines carry no id');
        await this.groups.assertLiveMembers(groupId, [dto.paidByMemberId]);
        const groupCurrency = await this.fx.groupCurrencyOf(groupId);
        const conv = await this.fx.convertEntry(dto.amount, dto.currencyCode ?? groupCurrency, groupCurrency, dto.fxRate);
        const billTotal = conv.fx.originalAmount ?? conv.amount;
        const discountAmount = dto.discountAmount ? dto.discountAmount : null;
        const bad = (0, group_items_1.validateItemLines)(items, billTotal, discountAmount);
        if (bad)
            throw this.linesRejected(bad);
        const rows = items.map((i, position) => ({
            id: (0, crypto_1.randomUUID)(),
            name: i.name,
            totalPrice: i.totalPrice,
            lineDiscount: i.lineDiscount ? i.lineDiscount : null,
            position,
        }));
        const shares = (0, group_items_1.computeItemizedShares)({ amount: conv.amount, originalAmount: conv.fx.originalAmount, discountAmount, paidByMemberId: dto.paidByMemberId }, rows, []);
        const now = new Date();
        try {
            await this.prisma.$transaction(async (tx) => {
                await this.groups.lockGroup(tx, groupId);
                await this.groups.assertLiveMembers(groupId, [dto.paidByMemberId], tx);
                await tx.groupExpense.create({
                    data: {
                        groupId,
                        description: dto.description,
                        amount: conv.amount,
                        ...conv.fx,
                        date: (0, group_util_1.toDateOnly)(dto.date),
                        paidByMemberId: dto.paidByMemberId,
                        splitType: 'exact',
                        createdByMemberId: actorId,
                        clientRequestId: dto.clientRequestId,
                        itemized: true,
                        discountAmount,
                        claimsOpenUntil: (0, group_items_1.claimWindowEnd)(now),
                        items: {
                            create: rows.map((r) => ({
                                id: r.id,
                                name: r.name,
                                totalPrice: r.totalPrice,
                                lineDiscount: r.lineDiscount,
                                position: r.position,
                            })),
                        },
                        shares: {
                            create: shares.map((s) => ({ memberId: s.memberId, shareValue: s.shareValue, shareAmount: s.shareAmount })),
                        },
                    },
                });
            });
        }
        catch (e) {
            if ((0, group_util_1.isP2002)(e))
                return this.groups.getDetail(groupId, actorId);
            throw e;
        }
        this.groups.notifyActivity(groupId, actorId);
        this.groups.afterLedgerWrite(groupId);
        return this.groups.getDetail(groupId, actorId);
    }
    async planItemizedUpdate(groupId, expense, storedItems, dto) {
        const paidBy = dto.paidByMemberId ?? expense.paidByMemberId;
        const { amount, originalAmount, fxData } = await this.fx.resolveEditFigures(groupId, expense, dto);
        const discountAmount = dto.discountAmount !== undefined
            ? dto.discountAmount || null
            : expense.discountAmount == null
                ? null
                : Number(expense.discountAmount);
        const storedIds = new Set(storedItems.map((i) => i.id));
        let next;
        if (dto.items !== undefined) {
            const seen = new Set();
            for (const i of dto.items) {
                if (i.id === undefined)
                    continue;
                if (!storedIds.has(i.id) || seen.has(i.id))
                    throw new common_1.NotFoundException('Item not found');
                seen.add(i.id);
            }
            next = dto.items.map((i, position) => ({
                id: i.id ?? (0, crypto_1.randomUUID)(),
                name: i.name,
                totalPrice: i.totalPrice,
                lineDiscount: i.lineDiscount ? i.lineDiscount : null,
                position,
                isNew: i.id === undefined,
            }));
        }
        else {
            next = storedItems.map((i) => ({
                id: i.id,
                name: i.name,
                totalPrice: Number(i.totalPrice),
                lineDiscount: i.lineDiscount == null ? null : Number(i.lineDiscount),
                position: i.position,
                isNew: false,
            }));
        }
        const bad = (0, group_items_1.validateItemLines)(next, originalAmount ?? amount, discountAmount);
        if (bad)
            throw this.linesRejected(bad);
        const keptIds = next.filter((i) => !i.isNew).map((i) => i.id);
        const removedIds = [...storedIds].filter((id) => !keptIds.includes(id));
        return { paidBy, amount, originalAmount, fxData, discountAmount, next, keptIds, removedIds };
    }
    async update(groupId, actorId, expense, dto) {
        if (dto.splitType !== undefined || dto.shares !== undefined) {
            throw new common_1.BadRequestException({ code: 'EXPENSE_ITEMIZED', message: 'An itemised expense is split by its claims' });
        }
        const paidBy = dto.paidByMemberId ?? expense.paidByMemberId;
        if (dto.paidByMemberId !== undefined)
            await this.groups.assertLiveMembers(groupId, [paidBy]);
        const loadItems = (db) => db.groupExpenseItem.findMany({ where: { groupExpenseId: expense.id }, orderBy: { position: 'asc' } });
        await this.planItemizedUpdate(groupId, expense, await loadItems(this.prisma), dto);
        await this.prisma.$transaction(async (tx) => {
            await this.groups.lockGroup(tx, groupId);
            await tx.groupExpense.update({ where: { id: expense.id }, data: { updatedAt: new Date() } });
            const fresh = await tx.groupExpense.findFirst({
                where: { id: expense.id, groupId, deletedAt: null, itemized: true },
            });
            if (!fresh)
                throw new common_1.NotFoundException('Expense not found');
            const { paidBy, amount, originalAmount, fxData, discountAmount, next, keptIds, removedIds } = await this.planItemizedUpdate(groupId, fresh, await loadItems(tx), dto);
            await this.groups.assertLiveMembers(groupId, [paidBy], tx);
            if (removedIds.length) {
                await tx.groupExpenseItem.deleteMany({ where: { id: { in: removedIds }, groupExpenseId: expense.id } });
            }
            if (dto.items !== undefined) {
                for (const i of next) {
                    const data = { name: i.name, totalPrice: i.totalPrice, lineDiscount: i.lineDiscount ?? null, position: i.position };
                    if (i.isNew)
                        await tx.groupExpenseItem.create({ data: { id: i.id, groupExpenseId: expense.id, ...data } });
                    else
                        await tx.groupExpenseItem.update({ where: { id: i.id }, data });
                }
            }
            const claims = keptIds.length
                ? (await tx.groupItemClaim.findMany({ where: { itemId: { in: keptIds } } })).map((c) => ({
                    itemId: c.itemId,
                    memberId: c.memberId,
                    shareBp: c.shareBp ?? null,
                }))
                : [];
            const shares = (0, group_items_1.computeItemizedShares)({ amount, originalAmount, discountAmount, paidByMemberId: paidBy }, next, claims);
            await tx.groupExpenseShare.deleteMany({ where: { groupExpenseId: expense.id } });
            await tx.groupExpense.update({
                where: { id: expense.id },
                data: {
                    description: dto.description ?? fresh.description,
                    amount,
                    ...fxData,
                    discountAmount,
                    date: dto.date ? (0, group_util_1.toDateOnly)(dto.date) : fresh.date,
                    paidByMemberId: paidBy,
                    shares: {
                        create: shares.map((s) => ({ memberId: s.memberId, shareValue: s.shareValue, shareAmount: s.shareAmount })),
                    },
                },
            });
        });
        this.groups.notifyActivity(groupId, actorId);
        this.groups.afterLedgerWrite(groupId);
        return this.groups.getDetail(groupId, actorId);
    }
}
exports.GroupItemizedExpenseService = GroupItemizedExpenseService;
//# sourceMappingURL=group-itemized-expense.service.js.map