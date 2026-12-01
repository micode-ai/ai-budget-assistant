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
var ShoppingReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShoppingReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const shopping_list_service_1 = require("./shopping-list.service");
const shopping_notification_ledger_service_1 = require("./shopping-notification-ledger.service");
const shopping_notification_dedup_util_1 = require("./shopping-notification-dedup.util");
const ni18n = require("../notifications/notification-i18n");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const LOG_RETENTION_DAYS = 90;
let ShoppingReminderCron = ShoppingReminderCron_1 = class ShoppingReminderCron {
    constructor(prisma, notificationsService, shoppingListService, ledger) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.shoppingListService = shoppingListService;
        this.ledger = ledger;
        this.logger = new common_1.Logger(ShoppingReminderCron_1.name);
    }
    minGapDays() {
        const v = Number(process.env.SHOPPING_REMINDER_MIN_GAP_DAYS);
        return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 2;
    }
    async handleShoppingReminders() {
        const since = new Date(Date.now() - 60 * 86_400_000);
        const accounts = await this.prisma.account.findMany({
            where: { expenses: { some: { isDeleted: false, date: { gte: since }, items: { some: { canonicalName: { not: null }, isDeleted: false } } } } },
            select: { id: true },
        });
        const gap = this.minGapDays();
        for (const account of accounts) {
            try {
                let due = [];
                try {
                    due = await this.shoppingListService.getRestockSuggestions(account.id);
                }
                catch (e) {
                    this.logger.warn(`restock suggestions failed for ${account.id}`, e);
                }
                let deals = [];
                try {
                    deals = await this.shoppingListService.getDeals(account.id);
                }
                catch (e) {
                    this.logger.warn(`deal suggestions failed for ${account.id}`, e);
                }
                if (!due.length && !deals.length)
                    continue;
                const members = await this.prisma.accountMember.findMany({
                    where: { accountId: account.id, user: { pushToken: { not: null }, isActive: true } },
                    select: { userId: true },
                });
                if (!members.length)
                    continue;
                const now = new Date();
                if (due.length && !(await this.ledger.withinFloor(account.id, 'shopping_reminder', gap, now))) {
                    const top = due[0];
                    const key = (0, shopping_notification_dedup_util_1.restockDedupKey)(top.canonicalName, top.lastPurchase);
                    if (await this.ledger.tryRecord(account.id, 'shopping_reminder', key)) {
                        const extra = due.length - 1;
                        for (const m of members) {
                            this.notificationsService
                                .sendToUser(m.userId, (lang) => ni18n.shoppingReminderTitle(lang), (lang) => ni18n.shoppingReminderBody(lang, top.canonicalName, extra), { type: 'shopping_reminder' }, 'shopping_reminder')
                                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ShoppingReminderCron.sendToUser#restock'));
                        }
                    }
                }
                if (deals.length && !(await this.ledger.withinFloor(account.id, 'shopping_deal', gap, now))) {
                    const top = deals[0];
                    const key = (0, shopping_notification_dedup_util_1.dealDedupKey)(top.canonicalName, top.merchant, (0, shopping_notification_dedup_util_1.weekBucket)(now));
                    if (await this.ledger.tryRecord(account.id, 'shopping_deal', key)) {
                        for (const m of members) {
                            this.notificationsService
                                .sendToUser(m.userId, (lang) => ni18n.shoppingDealTitle(lang), (lang) => ni18n.shoppingDealBody(lang, top.canonicalName, top.merchant, top.dropPct), { type: 'shopping_deal' }, 'shopping_deal')
                                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ShoppingReminderCron.sendToUser#deal'));
                        }
                    }
                }
            }
            catch (e) {
                this.logger.warn(`shopping reminder run failed for ${account.id}`, e);
            }
        }
    }
    async cleanupOldLogs() {
        try {
            const deleted = await this.ledger.deleteOlderThan(LOG_RETENTION_DAYS);
            if (deleted)
                this.logger.log(`cleaned ${deleted} old shopping notification log rows`);
        }
        catch (e) {
            this.logger.warn('shopping notification log cleanup failed', e);
        }
    }
};
exports.ShoppingReminderCron = ShoppingReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 10 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShoppingReminderCron.prototype, "handleShoppingReminders", null);
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShoppingReminderCron.prototype, "cleanupOldLogs", null);
exports.ShoppingReminderCron = ShoppingReminderCron = ShoppingReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        shopping_list_service_1.ShoppingListService,
        shopping_notification_ledger_service_1.ShoppingNotificationLedger])
], ShoppingReminderCron);
//# sourceMappingURL=shopping-reminder.cron.js.map