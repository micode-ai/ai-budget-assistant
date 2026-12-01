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
var MerchantCapsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MerchantCapsService = exports.MAX_MERCHANT_CAPS_PER_ACCOUNT = exports.MERCHANT_CAP_THRESHOLDS = void 0;
exports.merchantKey = merchantKey;
exports.monthPeriod = monthPeriod;
exports.reachedThreshold = reachedThreshold;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const refund_netting_1 = require("../../common/utils/refund-netting");
exports.MERCHANT_CAP_THRESHOLDS = [80, 100];
exports.MAX_MERCHANT_CAPS_PER_ACCOUNT = 30;
function merchantKey(raw) {
    return raw.trim().toLowerCase();
}
function monthPeriod(today) {
    const y = today.getFullYear();
    const m = today.getMonth();
    return {
        period: `${y}-${String(m + 1).padStart(2, '0')}`,
        start: new Date(y, m, 1),
        end: new Date(y, m + 1, 0, 23, 59, 59, 999),
    };
}
function reachedThreshold(percentUsed) {
    let hit = null;
    for (const t of exports.MERCHANT_CAP_THRESHOLDS)
        if (percentUsed >= t)
            hit = t;
    return hit;
}
let MerchantCapsService = MerchantCapsService_1 = class MerchantCapsService {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.logger = new common_1.Logger(MerchantCapsService_1.name);
    }
    async spentAtMerchant(accountId, cap, start, end) {
        const agg = await this.prisma.expense.aggregate({
            where: {
                accountId,
                currencyCode: cap.currencyCode,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                merchant: { equals: cap.merchantNormalized, mode: 'insensitive' },
                date: { gte: start, lte: end },
            },
            _sum: { amount: true },
        });
        const refunded = await (0, refund_netting_1.sumRefundsForExpenses)(this.prisma, accountId, { merchant: { equals: cap.merchantNormalized, mode: 'insensitive' } }, { gte: start, lte: end }, cap.currencyCode);
        return Math.max(0, Math.round((Number(agg._sum.amount ?? 0) - refunded) * 100) / 100);
    }
    async toResponse(cap, today = new Date()) {
        const { start, end } = monthPeriod(today);
        const spent = await this.spentAtMerchant(cap.accountId, cap, start, end);
        const amount = Number(cap.amount);
        return {
            id: cap.id,
            merchantNormalized: cap.merchantNormalized,
            merchantLabel: cap.merchantLabel,
            amount,
            currencyCode: cap.currencyCode,
            spent,
            percentUsed: amount > 0 ? (spent / amount) * 100 : 0,
        };
    }
    async list(accountId) {
        const caps = await this.prisma.merchantSpendingCap.findMany({
            where: { accountId },
            orderBy: { merchantNormalized: 'asc' },
        });
        return Promise.all(caps.map((c) => this.toResponse(c)));
    }
    async upsert(accountId, userId, dto) {
        const key = merchantKey(dto.merchant);
        if (!key)
            throw new common_1.BadRequestException('Merchant is required');
        const existing = await this.prisma.merchantSpendingCap.findUnique({
            where: { accountId_merchantNormalized: { accountId, merchantNormalized: key } },
            select: { id: true },
        });
        if (!existing) {
            const count = await this.prisma.merchantSpendingCap.count({ where: { accountId } });
            if (count >= exports.MAX_MERCHANT_CAPS_PER_ACCOUNT) {
                throw new common_1.BadRequestException(`At most ${exports.MAX_MERCHANT_CAPS_PER_ACCOUNT} merchant caps per account`);
            }
        }
        const data = {
            amount: dto.amount,
            currencyCode: dto.currencyCode.toUpperCase(),
            merchantLabel: dto.merchant.trim(),
            lastAlertPeriod: null,
            lastAlertThreshold: null,
        };
        const cap = await this.prisma.merchantSpendingCap.upsert({
            where: { accountId_merchantNormalized: { accountId, merchantNormalized: key } },
            create: { accountId, userId, merchantNormalized: key, ...data },
            update: data,
        });
        return this.toResponse(cap);
    }
    async remove(accountId, id) {
        const res = await this.prisma.merchantSpendingCap.deleteMany({ where: { id, accountId } });
        if (res.count === 0)
            throw new common_1.NotFoundException('Cap not found');
        return { success: true };
    }
    async checkAccount(accountId, currencyCode, today = new Date()) {
        try {
            const caps = await this.prisma.merchantSpendingCap.findMany({ where: { accountId, currencyCode } });
            const { period, start, end } = monthPeriod(today);
            for (const cap of caps) {
                const amount = Number(cap.amount);
                if (amount <= 0)
                    continue;
                const spent = await this.spentAtMerchant(accountId, cap, start, end);
                const threshold = reachedThreshold((spent / amount) * 100);
                if (threshold === null)
                    continue;
                const already = cap.lastAlertPeriod === period ? (cap.lastAlertThreshold ?? 0) : 0;
                if (threshold <= already)
                    continue;
                const claim = await this.prisma.merchantSpendingCap.updateMany({
                    where: {
                        id: cap.id,
                        lastAlertPeriod: cap.lastAlertPeriod,
                        lastAlertThreshold: cap.lastAlertThreshold,
                    },
                    data: { lastAlertPeriod: period, lastAlertThreshold: threshold },
                });
                if (claim.count === 0)
                    continue;
                const params = {
                    merchant: cap.merchantLabel,
                    threshold,
                    spent: spent.toFixed(2),
                    cap: amount.toFixed(2),
                    currencyCode: cap.currencyCode,
                };
                const ok = await this.notifications.sendToUser(cap.userId, (lang) => ni18n.merchantCapTitle(lang, params), (lang) => ni18n.merchantCapBody(lang, params), { capId: cap.id, thresholdPercentage: threshold, merchant: cap.merchantLabel }, 'budget_alert');
                if (!ok) {
                    await this.prisma.merchantSpendingCap.updateMany({
                        where: { id: cap.id, lastAlertPeriod: period, lastAlertThreshold: threshold },
                        data: { lastAlertPeriod: cap.lastAlertPeriod, lastAlertThreshold: cap.lastAlertThreshold },
                    });
                }
            }
        }
        catch (error) {
            this.logger.warn(`Merchant cap check failed: ${error}`);
        }
    }
};
exports.MerchantCapsService = MerchantCapsService;
exports.MerchantCapsService = MerchantCapsService = MerchantCapsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], MerchantCapsService);
//# sourceMappingURL=merchant-caps.service.js.map