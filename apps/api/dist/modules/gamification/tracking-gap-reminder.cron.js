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
var TrackingGapReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrackingGapReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const BATCH_SIZE = 500;
let TrackingGapReminderCron = TrackingGapReminderCron_1 = class TrackingGapReminderCron {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(TrackingGapReminderCron_1.name);
    }
    async handleTrackingGapReminders() {
        this.logger.log('Running tracking gap reminder cron...');
        const now = new Date();
        const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        let sent = 0;
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.user.findMany({
            where: {
                notifyTrackingGap: true,
                pushToken: { not: null },
                isActive: true,
            },
            select: {
                id: true,
                streaks: {
                    where: { streakType: 'daily_tracking' },
                    select: { lastActivityDate: true },
                    orderBy: { lastActivityDate: 'desc' },
                },
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const users of pages) {
            for (const user of users) {
                if (user.streaks.length === 0)
                    continue;
                const latestActivityDate = user.streaks[0].lastActivityDate;
                const lastActive = new Date(Date.UTC(latestActivityDate.getFullYear(), latestActivityDate.getMonth(), latestActivityDate.getDate()));
                const diffMs = todayUtc.getTime() - lastActive.getTime();
                const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
                if (diffDays < 3)
                    continue;
                if (diffDays % 3 !== 0)
                    continue;
                this.notificationsService
                    .sendToUser(user.id, (lang) => ni18n.trackingGapTitle(lang), (lang) => ni18n.trackingGapBody(lang), {}, 'tracking_gap_reminder')
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TrackingGapReminderCron.sendToUser'));
                sent++;
            }
        }
        this.logger.log(`Tracking gap reminder cron complete. Sent ${sent} notifications.`);
    }
};
exports.TrackingGapReminderCron = TrackingGapReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 10 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], TrackingGapReminderCron.prototype, "handleTrackingGapReminders", null);
exports.TrackingGapReminderCron = TrackingGapReminderCron = TrackingGapReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], TrackingGapReminderCron);
//# sourceMappingURL=tracking-gap-reminder.cron.js.map