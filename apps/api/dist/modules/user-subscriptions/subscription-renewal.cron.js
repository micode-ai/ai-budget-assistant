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
var SubscriptionRenewalCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionRenewalCron = void 0;
exports.addCycle = addCycle;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const BATCH_SIZE = 500;
function addCycle(date, cycle) {
    const next = new Date(date);
    if (cycle === 'weekly') {
        next.setDate(next.getDate() + 7);
    }
    else {
        const day = next.getDate();
        next.setDate(1);
        if (cycle === 'quarterly')
            next.setMonth(next.getMonth() + 3);
        else if (cycle === 'yearly')
            next.setFullYear(next.getFullYear() + 1);
        else
            next.setMonth(next.getMonth() + 1);
        const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
        next.setDate(Math.min(day, lastDay));
    }
    return next;
}
let SubscriptionRenewalCron = SubscriptionRenewalCron_1 = class SubscriptionRenewalCron {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(SubscriptionRenewalCron_1.name);
    }
    async handleDueRenewals() {
        this.logger.log('Running subscription auto-charge cron...');
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.userSubscription.findMany({
            where: { isActive: true, nextRenewalDate: { lte: today } },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        let charged = 0;
        let scanned = 0;
        for await (const due of pages) {
            scanned += due.length;
            for (const sub of due) {
                const owner = await this.prisma.accountMember.findFirst({
                    where: { accountId: sub.accountId, role: 'owner' },
                    select: { userId: true },
                    orderBy: { joinedAt: 'asc' },
                });
                const fallback = owner
                    ? null
                    : await this.prisma.accountMember.findFirst({
                        where: { accountId: sub.accountId },
                        select: { userId: true },
                        orderBy: { joinedAt: 'asc' },
                    });
                const userId = owner?.userId ?? fallback?.userId;
                if (!userId) {
                    this.logger.warn(`Subscription ${sub.id}: account ${sub.accountId} has no members; skipping`);
                    continue;
                }
                const chargeDate = new Date(sub.nextRenewalDate);
                chargeDate.setHours(0, 0, 0, 0);
                const cycle = (['monthly', 'yearly', 'quarterly', 'weekly'].includes(sub.billingCycle)
                    ? sub.billingCycle
                    : 'monthly');
                const nextDate = addCycle(chargeDate, cycle);
                try {
                    await this.prisma.$transaction([
                        this.prisma.expense.create({
                            data: {
                                clientId: (0, crypto_1.randomUUID)(),
                                accountId: sub.accountId,
                                userId,
                                amount: sub.amount,
                                currencyCode: sub.currencyCode,
                                description: sub.name,
                                categoryId: sub.categoryId ?? null,
                                date: chargeDate,
                                source: 'manual',
                                userSubscriptionId: sub.id,
                            },
                        }),
                        this.prisma.userSubscription.update({
                            where: { id: sub.id },
                            data: { nextRenewalDate: nextDate },
                        }),
                    ]);
                    charged++;
                }
                catch (err) {
                    this.logger.error(`Failed to auto-charge subscription ${sub.id}: ${err}`);
                    continue;
                }
                const amount = Number(sub.amount).toFixed(2);
                const { name, currencyCode } = sub;
                this.notificationsService
                    .sendToUser(userId, (lang) => ni18n.subscriptionChargedTitle(lang, { name }), (lang) => ni18n.subscriptionChargedBody(lang, { name, amount, currencyCode }), { subscriptionId: sub.id, charged: true }, 'subscription_renewal')
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SubscriptionRenewalCron.sendToUser#charged'));
            }
        }
        if (scanned === 0) {
            this.logger.log('No subscription renewals due');
            return;
        }
        this.logger.log(`Subscription auto-charge complete — created ${charged} expense(s)`);
    }
    async handleRenewalReminders() {
        this.logger.log('Running subscription renewal reminder cron...');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const threeDaysFromNow = new Date(today);
        threeDaysFromNow.setDate(today.getDate() + 3);
        const threeDaysEnd = new Date(threeDaysFromNow);
        threeDaysEnd.setHours(23, 59, 59, 999);
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.userSubscription.findMany({
            where: {
                isActive: true,
                nextRenewalDate: { gte: threeDaysFromNow, lte: threeDaysEnd },
            },
            include: {
                account: {
                    include: {
                        members: { select: { userId: true } },
                    },
                },
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        let total = 0;
        for await (const subscriptions of pages) {
            total += subscriptions.length;
            for (const sub of subscriptions) {
                const userIds = sub.account.members.map((m) => m.userId);
                const amount = Number(sub.amount).toFixed(2);
                const { name, currencyCode } = sub;
                for (const userId of userIds) {
                    this.notificationsService
                        .sendToUser(userId, (lang) => ni18n.subscriptionReminderTitle(lang, { name }), (lang) => ni18n.subscriptionReminderBody(lang, { name, amount, currencyCode }), { subscriptionId: sub.id }, 'subscription_renewal')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SubscriptionRenewalCron.sendToUser#reminder'));
                }
            }
        }
        if (total === 0) {
            this.logger.log('No subscription renewals in 3 days');
            return;
        }
        this.logger.log(`Sent renewal reminders for ${total} subscriptions`);
    }
};
exports.SubscriptionRenewalCron = SubscriptionRenewalCron;
__decorate([
    (0, schedule_1.Cron)('0 8 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SubscriptionRenewalCron.prototype, "handleDueRenewals", null);
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SubscriptionRenewalCron.prototype, "handleRenewalReminders", null);
exports.SubscriptionRenewalCron = SubscriptionRenewalCron = SubscriptionRenewalCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], SubscriptionRenewalCron);
//# sourceMappingURL=subscription-renewal.cron.js.map