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
exports.ReceiptSplitGuestService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const receipt_content_type_1 = require("./helpers/receipt-content-type");
const notification_i18n_1 = require("../notifications/notification-i18n");
const MAX_FLAG_NOTE_LENGTH = 500;
let ReceiptSplitGuestService = class ReceiptSplitGuestService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async findUsableParticipant(token) {
        const base = (await this.prisma.receiptSplitParticipant.findUnique({
            where: { token },
            select: {
                id: true,
                expenseId: true,
                name: true,
                amount: true,
                currencyCode: true,
                itemIds: true,
                itemShareBp: true,
                openedAt: true,
                claimedAt: true,
                settledAt: true,
                cancelledAt: true,
                expiresAt: true,
            },
        }));
        if (!base)
            return null;
        if (base.cancelledAt)
            return null;
        if (base.expiresAt <= new Date())
            return null;
        const withExpense = (await this.prisma.receiptSplitParticipant.findUnique({
            where: { id: base.id },
            select: {
                expense: {
                    select: {
                        merchant: true,
                        date: true,
                        userId: true,
                        paidByUserId: true,
                        accountId: true,
                        items: {
                            where: { isDeleted: false },
                            select: { id: true, description: true, totalPrice: true },
                        },
                    },
                },
            },
        }));
        if (!withExpense?.expense)
            return null;
        return { ...base, expense: withExpense.expense };
    }
    async hasReceiptImage(expenseId) {
        const row = await this.prisma.expense.findFirst({
            where: { id: expenseId, isDeleted: false, receiptImage: { not: null } },
            select: { id: true },
        });
        return row !== null;
    }
    async countClaimantsByItem(expenseId) {
        const rows = await this.prisma.receiptSplitParticipant.findMany({
            where: { expenseId, cancelledAt: null },
            select: { itemIds: true },
        });
        const counts = new Map();
        for (const row of rows) {
            if (!Array.isArray(row.itemIds))
                continue;
            for (const itemId of new Set(row.itemIds)) {
                if (typeof itemId !== 'string')
                    continue;
                counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
            }
        }
        return counts;
    }
    async getActiveFlagsForParticipant(participantId) {
        const rows = await this.prisma.receiptSplitFlag.findMany({
            where: { participantId, resolvedAt: null },
            select: { itemId: true },
        });
        return new Set(rows.map((r) => r.itemId));
    }
    async findUsableGroupAnchor(groupToken) {
        const anchor = await this.prisma.receiptSplitParticipant.findUnique({
            where: { groupToken },
            select: { id: true, expenseId: true, cancelledAt: true, expiresAt: true },
        });
        if (!anchor)
            return null;
        if (anchor.cancelledAt)
            return null;
        if (anchor.expiresAt <= new Date())
            return null;
        return { id: anchor.id, expenseId: anchor.expenseId };
    }
    async resolvePayer(expense) {
        const payerId = expense.paidByUserId ?? expense.userId;
        const user = await this.prisma.user.findUnique({
            where: { id: payerId },
            select: {
                name: true,
                paymentMethod: true,
                paymentHandle: true,
                paymentMethods: {
                    orderBy: { sortOrder: 'asc' },
                    select: { method: true, handle: true },
                },
            },
        });
        if (user?.paymentMethods && user.paymentMethods.length > 0) {
            return { name: user.name ?? '', methods: user.paymentMethods };
        }
        let paymentMethod = user?.paymentMethod ?? null;
        let paymentHandle = user?.paymentHandle ?? null;
        if (!paymentMethod || !paymentHandle) {
            const member = await this.prisma.accountMember.findFirst({
                where: { accountId: expense.accountId, userId: payerId },
                select: { paymentMethod: true, paymentHandle: true },
            });
            paymentMethod = paymentMethod ?? member?.paymentMethod ?? null;
            paymentHandle = paymentHandle ?? member?.paymentHandle ?? null;
        }
        const methods = paymentMethod && paymentHandle ? [{ method: paymentMethod, handle: paymentHandle }] : [];
        return { name: user?.name ?? '', methods };
    }
    async loadPageData(participant) {
        const payer = await this.resolvePayer(participant.expense);
        const [claimantsByItem, hasReceipt, flaggedKeys] = await Promise.all([
            Array.isArray(participant.itemIds)
                ? this.countClaimantsByItem(participant.expenseId)
                : Promise.resolve(new Map()),
            this.hasReceiptImage(participant.expenseId),
            this.getActiveFlagsForParticipant(participant.id),
        ]);
        return { payer, claimantsByItem, hasReceipt, flaggedKeys };
    }
    async markOpened(participant) {
        if (participant.openedAt)
            return;
        await this.prisma.receiptSplitParticipant.update({
            where: { id: participant.id },
            data: { openedAt: new Date() },
        });
    }
    async getGroupPicker(anchor) {
        const siblings = await this.prisma.receiptSplitParticipant.findMany({
            where: { expenseId: anchor.expenseId, cancelledAt: null },
            orderBy: { seq: 'asc' },
            select: { seq: true, name: true },
        });
        const expense = await this.prisma.expense.findUnique({
            where: { id: anchor.expenseId },
            select: { merchant: true },
        });
        return { merchant: expense?.merchant ?? null, siblings };
    }
    async findGroupSibling(anchor, seq) {
        return this.prisma.receiptSplitParticipant.findFirst({
            where: { expenseId: anchor.expenseId, seq, cancelledAt: null },
            select: { name: true, token: true },
        });
    }
    async findReceiptFile(token) {
        const participant = await this.prisma.receiptSplitParticipant.findUnique({
            where: { token },
            select: { expenseId: true, cancelledAt: true, expiresAt: true },
        });
        if (!participant)
            return null;
        if (participant.cancelledAt)
            return null;
        if (participant.expiresAt <= new Date())
            return null;
        const expense = await this.prisma.expense.findFirst({
            where: { id: participant.expenseId, isDeleted: false },
            select: { receiptImage: true, receiptMimeType: true },
        });
        if (!expense?.receiptImage)
            return null;
        const buffer = Buffer.from(expense.receiptImage);
        const contentType = (0, receipt_content_type_1.sniffReceiptContentType)(buffer, expense.receiptMimeType);
        if (!contentType)
            return null;
        return { buffer, contentType };
    }
    async claimPaid(participant) {
        const claimedAt = new Date();
        const claim = await this.prisma.receiptSplitParticipant.updateMany({
            where: { id: participant.id, claimedAt: null },
            data: { claimedAt },
        });
        if (claim.count !== 1)
            return null;
        const expense = participant.expense;
        const payerId = expense.paidByUserId ?? expense.userId;
        const claimedAmount = Number(participant.amount).toFixed(2);
        void this.notificationsService
            .sendToUser(payerId, (lang) => (0, notification_i18n_1.splitPaymentClaimedTitle)(lang, { name: participant.name }), (lang) => (0, notification_i18n_1.splitPaymentClaimedBody)(lang, { amount: claimedAmount, currencyCode: participant.currencyCode }), { participantId: participant.id }, 'split_payment_claimed')
            .catch(() => undefined);
        return claimedAt;
    }
    async flagItem(participant, dto) {
        const claimedItemIds = Array.isArray(participant.itemIds) ? participant.itemIds : [];
        const rawItemId = dto.itemId?.trim();
        const itemId = rawItemId && claimedItemIds.includes(rawItemId) ? rawItemId : null;
        const rawNote = dto.note?.trim();
        const note = rawNote ? rawNote.slice(0, MAX_FLAG_NOTE_LENGTH) : null;
        const existing = await this.prisma.receiptSplitFlag.findFirst({
            where: { participantId: participant.id, itemId, resolvedAt: null },
            select: { id: true },
        });
        if (existing) {
            await this.prisma.receiptSplitFlag.update({
                where: { id: existing.id },
                data: { note },
            });
            return;
        }
        const expense = participant.expense;
        await this.prisma.receiptSplitFlag.create({
            data: {
                accountId: expense.accountId,
                participantId: participant.id,
                expenseId: participant.expenseId,
                itemId,
                note,
            },
        });
        const payerId = expense.paidByUserId ?? expense.userId;
        void this.notificationsService
            .sendToUser(payerId, (lang) => (0, notification_i18n_1.splitItemFlaggedTitle)(lang, { name: participant.name }), (lang) => (0, notification_i18n_1.splitItemFlaggedBody)(lang), { participantId: participant.id }, 'split_item_flagged')
            .catch(() => undefined);
    }
};
exports.ReceiptSplitGuestService = ReceiptSplitGuestService;
exports.ReceiptSplitGuestService = ReceiptSplitGuestService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], ReceiptSplitGuestService);
//# sourceMappingURL=receipt-split-guest.service.js.map