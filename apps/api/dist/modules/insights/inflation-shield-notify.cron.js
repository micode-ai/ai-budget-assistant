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
var InflationShieldNotifyCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InflationShieldNotifyCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const inflation_shield_service_1 = require("./inflation-shield.service");
const insight_notification_ledger_service_1 = require("./insight-notification-ledger.service");
const insight_notification_dedup_util_1 = require("./insight-notification-dedup.util");
const ni18n = require("../notifications/notification-i18n");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const LOG_RETENTION_DAYS = 90;
let InflationShieldNotifyCron = InflationShieldNotifyCron_1 = class InflationShieldNotifyCron {
    constructor(prisma, notificationsService, inflationShieldService, ledger) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.inflationShieldService = inflationShieldService;
        this.ledger = ledger;
        this.logger = new common_1.Logger(InflationShieldNotifyCron_1.name);
    }
    async handleInflationShieldNotifications() {
        const since = new Date(Date.now() - 60 * 86_400_000);
        const accounts = await this.prisma.account.findMany({
            where: { expenses: { some: { isDeleted: false, date: { gte: since }, items: { some: { canonicalName: { not: null }, isDeleted: false } } } } },
            select: { id: true },
        });
        for (const account of accounts) {
            try {
                const owner = await this.prisma.accountMember.findFirst({
                    where: { accountId: account.id, role: 'owner' },
                    select: { userId: true, user: { select: { currencyCode: true } } },
                    orderBy: { joinedAt: 'asc' },
                });
                const fallback = owner
                    ? null
                    : await this.prisma.accountMember.findFirst({
                        where: { accountId: account.id },
                        select: { userId: true, user: { select: { currencyCode: true } } },
                        orderBy: { joinedAt: 'asc' },
                    });
                const resolved = owner ?? fallback;
                if (!resolved)
                    continue;
                const ownerUserId = resolved.userId;
                const baseCurrency = resolved.user.currencyCode;
                let shield;
                try {
                    shield = await this.inflationShieldService.getShield(account.id, ownerUserId, baseCurrency);
                }
                catch (e) {
                    this.logger.warn(`inflation shield fetch failed for ${account.id}`, e);
                    continue;
                }
                if (!shield.hasEnoughData || shield.items.length === 0)
                    continue;
                const top = shield.items.reduce((best, item) => (item.projectedSaving > best.projectedSaving ? item : best));
                const now = new Date();
                const key = (0, insight_notification_dedup_util_1.shieldDedupKey)(top.canonicalName, (0, insight_notification_dedup_util_1.monthBucket)(now));
                if (!(await this.ledger.tryRecord(account.id, 'inflation_shield', key)))
                    continue;
                const members = await this.prisma.accountMember.findMany({
                    where: { accountId: account.id, user: { pushToken: { not: null }, isActive: true } },
                    select: { userId: true },
                });
                if (!members.length)
                    continue;
                const monthlyChangePct = Math.round(top.monthlyChangePct);
                for (const m of members) {
                    this.notificationsService
                        .sendToUser(m.userId, (lang) => ni18n.inflationShieldTitle(lang), (lang) => ni18n.inflationShieldBody(lang, top.canonicalName, monthlyChangePct), { type: 'inflation_shield' }, 'inflation_shield')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'InflationShieldNotifyCron.sendToUser'));
                }
            }
            catch (e) {
                this.logger.warn(`inflation shield notify run failed for ${account.id}`, e);
            }
        }
    }
    async cleanupOldLogs() {
        try {
            const deleted = await this.ledger.deleteOlderThan(LOG_RETENTION_DAYS);
            if (deleted)
                this.logger.log(`cleaned ${deleted} old insight notification log rows`);
        }
        catch (e) {
            this.logger.warn('insight notification log cleanup failed', e);
        }
    }
};
exports.InflationShieldNotifyCron = InflationShieldNotifyCron;
__decorate([
    (0, schedule_1.Cron)('0 11 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InflationShieldNotifyCron.prototype, "handleInflationShieldNotifications", null);
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InflationShieldNotifyCron.prototype, "cleanupOldLogs", null);
exports.InflationShieldNotifyCron = InflationShieldNotifyCron = InflationShieldNotifyCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        inflation_shield_service_1.InflationShieldService,
        insight_notification_ledger_service_1.InsightNotificationLedger])
], InflationShieldNotifyCron);
//# sourceMappingURL=inflation-shield-notify.cron.js.map