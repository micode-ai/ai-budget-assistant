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
var TripSettleUpReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TripSettleUpReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
let TripSettleUpReminderCron = TripSettleUpReminderCron_1 = class TripSettleUpReminderCron {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(TripSettleUpReminderCron_1.name);
    }
    async handleTripEndings() {
        this.logger.log('Running trip settle-up reminder cron...');
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        const endedTrips = await this.prisma.account.findMany({
            where: { type: 'trip', tripStatus: 'active', tripEndDate: { lt: today } },
            select: { id: true, name: true },
        });
        for (const trip of endedTrips) {
            await this.prisma.account.update({
                where: { id: trip.id },
                data: { tripStatus: 'settling' },
            });
            const members = await this.prisma.accountMember.findMany({
                where: { accountId: trip.id },
                select: { userId: true },
            });
            for (const member of members) {
                this.notificationsService
                    .sendToUser(member.userId, (lang) => ni18n.tripSettleUpTitle(lang, { tripName: trip.name }), (lang) => ni18n.tripSettleUpBody(lang, { tripName: trip.name }), { accountId: trip.id }, 'trip_settle_up')
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TripSettleUpReminderCron.sendToUser'));
            }
        }
        this.logger.log('Trip settle-up reminder cron complete');
    }
};
exports.TripSettleUpReminderCron = TripSettleUpReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], TripSettleUpReminderCron.prototype, "handleTripEndings", null);
exports.TripSettleUpReminderCron = TripSettleUpReminderCron = TripSettleUpReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], TripSettleUpReminderCron);
//# sourceMappingURL=trip-settle-up-reminder.cron.js.map