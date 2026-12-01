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
exports.ReceiptSplitService = void 0;
const crypto_1 = require("crypto");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../database/prisma.service");
const debts_service_1 = require("../debts/debts.service");
const split_calculator_1 = require("./split-calculator");
const recent_participants_util_1 = require("./recent-participants.util");
const TOKEN_BYTES = 16;
const SPLIT_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;
const AMOUNT_TOLERANCE = 0.01;
const MAX_PARTICIPANTS = 20;
const MAX_NAME_LENGTH = 60;
const BP_FULL = 10000;
const GUEST_LINK_BASE = process.env.APP_PUBLIC_URL || 'https://api.ai-budget.pl';
const cleanupLogger = new common_1.Logger('ReceiptSplitCleanup');
function normalizeItemIds(value) {
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
}
function normalizeItemShareBp(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return {};
    const out = {};
    for (const [itemId, bp] of Object.entries(value)) {
        if (typeof bp === 'number' && Number.isFinite(bp))
            out[itemId] = bp;
    }
    return out;
}
function toFlagDto(flag) {
    return { id: flag.id, itemId: flag.itemId, note: flag.note, createdAt: flag.createdAt.toISOString() };
}
async function expireSplitParticipants(prisma, expenseId, opts = {}) {
    const participants = await prisma.receiptSplitParticipant.findMany({
        where: { expenseId },
        select: { id: true, debtExpenseId: true },
    });
    if (participants.length === 0)
        return;
    const debtExpenseIds = participants
        .map((p) => p.debtExpenseId)
        .filter((id) => !!id);
    await prisma.$transaction(async (tx) => {
        if (debtExpenseIds.length > 0) {
            await tx.expense.updateMany({
                where: { id: { in: debtExpenseIds } },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            });
        }
        const now = new Date();
        await tx.receiptSplitParticipant.updateMany({
            where: { expenseId },
            data: opts.cancelled ? { expiresAt: now, cancelledAt: now } : { expiresAt: now },
        });
    });
}
let ReceiptSplitService = class ReceiptSplitService {
    constructor(prisma, debtsService) {
        this.prisma = prisma;
        this.debtsService = debtsService;
    }
    async resolveExpense(accountId, id) {
        const expense = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id }, { clientId: id }] },
            select: {
                id: true,
                accountId: true,
                amount: true,
                currencyCode: true,
                merchant: true,
                userId: true,
                paidByUserId: true,
                discountAmount: true,
                items: { where: { isDeleted: false }, select: { id: true, totalPrice: true } },
            },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        return expense;
    }
    async assertNotEncrypted(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        if ((account?.encryptionTier ?? 0) >= 2) {
            throw new common_1.BadRequestException('Cannot split a receipt on a fully end-to-end encrypted account');
        }
    }
    statusFor(p) {
        if (p.settledAt)
            return 'settled';
        if (p.claimedAt)
            return 'claimed';
        if (p.openedAt)
            return 'opened';
        return 'sent';
    }
    async resolvePayerLanguage(expense) {
        const payerId = expense.paidByUserId ?? expense.userId;
        const user = await this.prisma.user.findUnique({
            where: { id: payerId },
            select: { language: true },
        });
        return user?.language ?? 'en';
    }
    buildGuestUrl(token, lang) {
        return `${GUEST_LINK_BASE}/s/${token}?lang=${lang}`;
    }
    buildGuestGroupUrl(groupToken, lang) {
        if (!groupToken)
            return null;
        return `${GUEST_LINK_BASE}/s/g/${groupToken}?lang=${lang}`;
    }
    async getActiveFlagsByParticipant(expenseId) {
        const rows = await this.prisma.receiptSplitFlag.findMany({
            where: { expenseId, resolvedAt: null },
            orderBy: { createdAt: 'asc' },
            select: { id: true, participantId: true, itemId: true, note: true, createdAt: true },
        });
        const map = new Map();
        for (const row of rows) {
            const list = map.get(row.participantId) ?? [];
            list.push({ id: row.id, itemId: row.itemId, note: row.note, createdAt: row.createdAt });
            map.set(row.participantId, list);
        }
        return map;
    }
    toStateResponse(expense, participants, lang, flagsByParticipant) {
        const participantSum = participants.reduce((sum, p) => sum + Number(p.amount), 0);
        const ownShare = Math.round((Number(expense.amount) - participantSum) * 100) / 100;
        const participantStates = participants.map((p) => ({
            id: p.id,
            name: p.name,
            amount: Number(p.amount),
            currencyCode: p.currencyCode,
            status: this.statusFor(p),
            url: this.buildGuestUrl(p.token, lang),
            flags: (flagsByParticipant.get(p.id) ?? []).map(toFlagDto),
            itemIds: normalizeItemIds(p.itemIds),
            itemShareBp: normalizeItemShareBp(p.itemShareBp),
        }));
        const anchor = participants.find((p) => p.seq === 0);
        return {
            expenseId: expense.id,
            ownShare,
            currencyCode: expense.currencyCode,
            participants: participantStates,
            groupUrl: this.buildGuestGroupUrl(anchor?.groupToken ?? null, lang),
        };
    }
    async createSplit(accountId, userId, expenseId, dto) {
        const expense = await this.resolveExpense(accountId, expenseId);
        await this.assertNotEncrypted(accountId);
        const lang = await this.resolvePayerLanguage(expense);
        const existing = await this.prisma.receiptSplitParticipant.findMany({
            where: { expenseId: expense.id, cancelledAt: null },
            orderBy: { createdAt: 'asc' },
        });
        if (existing.length > 0) {
            const flagsByParticipant = await this.getActiveFlagsByParticipant(expense.id);
            return this.toStateResponse(expense, existing, lang, flagsByParticipant);
        }
        const participants = dto.participants ?? [];
        if (participants.length < 1) {
            throw new common_1.BadRequestException('At least one participant is required');
        }
        if (participants.length > MAX_PARTICIPANTS) {
            throw new common_1.BadRequestException(`At most ${MAX_PARTICIPANTS} participants are allowed`);
        }
        const trimmedNames = participants.map((p) => (p.name ?? '').trim());
        if (trimmedNames.some((n) => n.length === 0)) {
            throw new common_1.BadRequestException('Participant name cannot be blank');
        }
        if (trimmedNames.some((n) => n.length > MAX_NAME_LENGTH)) {
            throw new common_1.BadRequestException(`Participant name cannot exceed ${MAX_NAME_LENGTH} characters`);
        }
        const validItemIds = new Set(expense.items.map((i) => i.id));
        for (const p of participants) {
            for (const itemId of p.itemIds ?? []) {
                if (!validItemIds.has(itemId)) {
                    throw new common_1.BadRequestException(`Item ${itemId} does not belong to this expense`);
                }
            }
        }
        const allocatedBpByItem = new Map();
        for (const p of participants) {
            const claimed = new Set(p.itemIds ?? []);
            for (const [itemId, bp] of Object.entries(p.itemShareBp ?? {})) {
                if (!claimed.has(itemId)) {
                    throw new common_1.BadRequestException(`Cannot set a share of item ${itemId} for a participant who does not claim it`);
                }
                if (!Number.isInteger(bp) || bp < 0 || bp > BP_FULL) {
                    throw new common_1.BadRequestException(`Share of item ${itemId} must be a whole number of basis points between 0 and ${BP_FULL}`);
                }
                const running = (allocatedBpByItem.get(itemId) ?? 0) + bp;
                if (running > BP_FULL) {
                    throw new common_1.BadRequestException(`Shares of item ${itemId} add up to more than 100%`);
                }
                allocatedBpByItem.set(itemId, running);
            }
        }
        const billTotal = Number(expense.amount);
        const participantKeys = participants.map((_, index) => String(index));
        const result = dto.mode === 'items'
            ? (0, split_calculator_1.resolveItemSplit)(expense.items.map((i) => ({ id: i.id, totalPrice: Number(i.totalPrice) })), participants.map((p, index) => ({
                participantId: String(index),
                itemIds: p.itemIds ?? [],
                itemShareBp: p.itemShareBp,
            })), billTotal, Number(expense.discountAmount ?? 0))
            : (0, split_calculator_1.resolveEqualSplit)(participantKeys, billTotal);
        const shareByKey = new Map(result.shares.map((s) => [s.participantId, s.amount]));
        for (const key of participantKeys) {
            const amount = shareByKey.get(key) ?? 0;
            if (amount <= 0) {
                throw new common_1.BadRequestException('Every participant must have a positive share');
            }
        }
        const sumShares = result.shares.reduce((sum, s) => sum + s.amount, 0);
        if (sumShares > billTotal + AMOUNT_TOLERANCE) {
            throw new common_1.BadRequestException('Participant shares exceed the bill total');
        }
        const expiresAt = new Date(Date.now() + SPLIT_EXPIRY_MS);
        try {
            const created = await this.prisma.$transaction(async (tx) => {
                const rows = [];
                for (let index = 0; index < participants.length; index++) {
                    const p = participants[index];
                    const amount = shareByKey.get(String(index)) ?? 0;
                    const name = trimmedNames[index];
                    const token = (0, crypto_1.randomBytes)(TOKEN_BYTES).toString('hex');
                    const groupToken = index === 0 ? (0, crypto_1.randomBytes)(TOKEN_BYTES).toString('hex') : undefined;
                    const debtExpense = await tx.expense.create({
                        data: {
                            accountId,
                            userId,
                            clientId: (0, crypto_1.randomUUID)(),
                            amount,
                            currencyCode: expense.currencyCode,
                            description: `Split: ${expense.merchant || 'receipt'} — ${name}`,
                            date: new Date(),
                            isDebt: true,
                            isSplitReceivable: true,
                            debtContactName: name,
                        },
                    });
                    const participantRow = await tx.receiptSplitParticipant.create({
                        data: {
                            accountId,
                            expenseId: expense.id,
                            seq: index,
                            name,
                            token,
                            groupToken,
                            amount,
                            currencyCode: expense.currencyCode,
                            itemIds: p.itemIds && p.itemIds.length > 0 ? p.itemIds : undefined,
                            itemShareBp: p.itemShareBp && Object.keys(p.itemShareBp).length > 0 ? p.itemShareBp : undefined,
                            debtExpenseId: debtExpense.id,
                            expiresAt,
                        },
                    });
                    rows.push(participantRow);
                }
                return rows;
            });
            return this.toStateResponse(expense, created, lang, new Map());
        }
        catch (err) {
            if (err?.code === 'P2002') {
                const race = await this.prisma.receiptSplitParticipant.findMany({
                    where: { expenseId: expense.id, cancelledAt: null },
                    orderBy: { createdAt: 'asc' },
                });
                if (race.length > 0) {
                    const flagsByParticipant = await this.getActiveFlagsByParticipant(expense.id);
                    return this.toStateResponse(expense, race, lang, flagsByParticipant);
                }
            }
            throw err;
        }
    }
    async getSplit(accountId, expenseId) {
        const expense = await this.resolveExpense(accountId, expenseId);
        const participants = await this.prisma.receiptSplitParticipant.findMany({
            where: { expenseId: expense.id, cancelledAt: null },
            orderBy: { createdAt: 'asc' },
        });
        if (participants.length === 0) {
            throw new common_1.NotFoundException('No split exists for this expense');
        }
        const lang = await this.resolvePayerLanguage(expense);
        const flagsByParticipant = await this.getActiveFlagsByParticipant(expense.id);
        return this.toStateResponse(expense, participants, lang, flagsByParticipant);
    }
    async confirmParticipant(accountId, userId, expenseId, participantId) {
        const expense = await this.resolveExpense(accountId, expenseId);
        const participant = await this.prisma.receiptSplitParticipant.findFirst({
            where: { id: participantId, accountId, expenseId: expense.id },
        });
        if (!participant) {
            throw new common_1.NotFoundException('Split participant not found');
        }
        if (participant.cancelledAt) {
            throw new common_1.BadRequestException('This split has been cancelled');
        }
        if (participant.settledAt) {
            throw new common_1.BadRequestException('This participant has already been confirmed as paid');
        }
        if (!participant.debtExpenseId) {
            throw new common_1.BadRequestException('This participant has no linked debt to settle');
        }
        const settledAtClaim = new Date();
        const claim = await this.prisma.receiptSplitParticipant.updateMany({
            where: { id: participant.id, settledAt: null },
            data: { settledAt: settledAtClaim },
        });
        if (claim.count !== 1) {
            throw new common_1.BadRequestException('This participant has already been confirmed as paid');
        }
        try {
            await this.debtsService.recordRepayment(accountId, userId, participant.debtExpenseId, Number(participant.amount));
        }
        catch (err) {
            await this.prisma.receiptSplitParticipant.updateMany({
                where: { id: participant.id, settledAt: settledAtClaim },
                data: { settledAt: null },
            });
            throw err;
        }
        const lang = await this.resolvePayerLanguage(expense);
        const ownFlags = await this.prisma.receiptSplitFlag.findMany({
            where: { participantId: participant.id, resolvedAt: null },
            orderBy: { createdAt: 'asc' },
            select: { id: true, itemId: true, note: true, createdAt: true },
        });
        return {
            id: participant.id,
            name: participant.name,
            amount: Number(participant.amount),
            currencyCode: participant.currencyCode,
            status: this.statusFor({ ...participant, settledAt: settledAtClaim }),
            url: this.buildGuestUrl(participant.token, lang),
            flags: ownFlags.map(toFlagDto),
            itemIds: normalizeItemIds(participant.itemIds),
            itemShareBp: normalizeItemShareBp(participant.itemShareBp),
        };
    }
    async resolveFlag(accountId, expenseId, flagId) {
        const expense = await this.resolveExpense(accountId, expenseId);
        const result = await this.prisma.receiptSplitFlag.updateMany({
            where: { id: flagId, expenseId: expense.id, resolvedAt: null },
            data: { resolvedAt: new Date() },
        });
        if (result.count === 0) {
            throw new common_1.NotFoundException('Flag not found or already resolved');
        }
        return { success: true };
    }
    async reassignItem(accountId, expenseId, itemId, participantIds) {
        const expense = await this.resolveExpense(accountId, expenseId);
        const participants = await this.prisma.receiptSplitParticipant.findMany({
            where: { expenseId: expense.id, cancelledAt: null },
            orderBy: { createdAt: 'asc' },
        });
        if (participants.length === 0) {
            throw new common_1.NotFoundException('No split exists for this expense');
        }
        const isItemModeSplit = participants.some((p) => normalizeItemIds(p.itemIds).length > 0);
        if (!isItemModeSplit) {
            throw new common_1.BadRequestException('This split has no line items to reassign');
        }
        if (participants.some((p) => p.claimedAt || p.settledAt)) {
            throw new common_1.BadRequestException('Cannot change this split — someone has already confirmed a payment. Cancel and recreate instead.');
        }
        const validItemIds = new Set(expense.items.map((i) => i.id));
        if (!validItemIds.has(itemId)) {
            throw new common_1.BadRequestException(`Item ${itemId} does not belong to this expense`);
        }
        const liveParticipantIds = new Set(participants.map((p) => p.id));
        for (const id of participantIds) {
            if (!liveParticipantIds.has(id)) {
                throw new common_1.BadRequestException(`Participant ${id} is not part of this split`);
            }
        }
        const { assignments, result } = (0, split_calculator_1.reassignSplitItem)(expense.items.map((i) => ({ id: i.id, totalPrice: Number(i.totalPrice) })), participants.map((p) => {
            const { [itemId]: _replaced, ...keptShares } = normalizeItemShareBp(p.itemShareBp);
            return {
                participantId: p.id,
                itemIds: normalizeItemIds(p.itemIds),
                itemShareBp: keptShares,
            };
        }), itemId, participantIds, Number(expense.amount), Number(expense.discountAmount ?? 0));
        const shareByParticipant = new Map(result.shares.map((s) => [s.participantId, s.amount]));
        for (const p of participants) {
            const amount = shareByParticipant.get(p.id) ?? 0;
            if (amount <= 0) {
                throw new common_1.BadRequestException(`This change would leave ${p.name} with nothing assigned — remove them via Cancel + recreate instead`);
            }
        }
        await this.prisma.$transaction(async (tx) => {
            for (const p of participants) {
                const newItemIds = assignments.find((a) => a.participantId === p.id)?.itemIds ?? [];
                const newAmount = shareByParticipant.get(p.id) ?? 0;
                const oldItemIds = normalizeItemIds(p.itemIds);
                const oldShares = normalizeItemShareBp(p.itemShareBp);
                const { [itemId]: droppedShare, ...newShares } = oldShares;
                const changed = newAmount !== Number(p.amount) ||
                    newItemIds.length !== oldItemIds.length ||
                    newItemIds.some((id) => !oldItemIds.includes(id)) ||
                    droppedShare !== undefined;
                if (!changed)
                    continue;
                await tx.receiptSplitParticipant.update({
                    where: { id: p.id },
                    data: {
                        itemIds: newItemIds,
                        amount: newAmount,
                        ...(droppedShare !== undefined
                            ? {
                                itemShareBp: Object.keys(newShares).length > 0 ? newShares : client_1.Prisma.DbNull,
                            }
                            : {}),
                    },
                });
                if (p.debtExpenseId) {
                    await tx.expense.update({
                        where: { id: p.debtExpenseId },
                        data: { amount: newAmount, syncVersion: { increment: 1 } },
                    });
                }
            }
            await tx.receiptSplitFlag.updateMany({
                where: { expenseId: expense.id, itemId, resolvedAt: null },
                data: { resolvedAt: new Date() },
            });
        });
        const lang = await this.resolvePayerLanguage(expense);
        const refreshed = await this.prisma.receiptSplitParticipant.findMany({
            where: { expenseId: expense.id, cancelledAt: null },
            orderBy: { createdAt: 'asc' },
        });
        const flagsByParticipant = await this.getActiveFlagsByParticipant(expense.id);
        return this.toStateResponse(expense, refreshed, lang, flagsByParticipant);
    }
    async getRecentParticipantNames(accountId, limitParam) {
        const limit = (0, recent_participants_util_1.resolveRecentParticipantsLimit)(limitParam);
        const rows = await this.prisma.receiptSplitParticipant.findMany({
            where: { accountId },
            select: { name: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: limit * recent_participants_util_1.RECENT_PARTICIPANTS_OVERFETCH_MULTIPLIER,
        });
        return { names: (0, recent_participants_util_1.dedupeRecentParticipantNames)(rows, limit) };
    }
    async cancelSplit(accountId, expenseId) {
        const expense = await this.resolveExpense(accountId, expenseId);
        await expireSplitParticipants(this.prisma, expense.id, { cancelled: true });
        return { success: true };
    }
    async expireForExpense(expenseId) {
        try {
            await expireSplitParticipants(this.prisma, expenseId);
        }
        catch (error) {
            cleanupLogger.warn(`expireForExpense failed for expense ${expenseId}: ${error}`);
        }
    }
};
exports.ReceiptSplitService = ReceiptSplitService;
exports.ReceiptSplitService = ReceiptSplitService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        debts_service_1.DebtsService])
], ReceiptSplitService);
//# sourceMappingURL=receipt-split.service.js.map