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
var TrialReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrialReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const mail_service_1 = require("../mail/mail.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const BATCH_SIZE = 500;
let TrialReminderCron = TrialReminderCron_1 = class TrialReminderCron {
    constructor(prisma, notificationsService, mailService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.mailService = mailService;
        this.logger = new common_1.Logger(TrialReminderCron_1.name);
    }
    async handleTrialReminder() {
        const now = new Date();
        const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const tomorrowEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
        const in3Start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3);
        const in3End = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 4);
        const tomorrowPages = (0, paginate_1.paginateById)((cursor) => this.prisma.subscription.findMany({
            where: {
                status: 'trialing',
                trialEnd: { gte: tomorrowStart, lt: tomorrowEnd },
            },
            include: {
                user: { select: { id: true, name: true, email: true, language: true } },
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        let tomorrowCount = 0;
        for await (const expiringTomorrow of tomorrowPages) {
            tomorrowCount += expiringTomorrow.length;
            for (const sub of expiringTomorrow) {
                const { user } = sub;
                if (!user)
                    continue;
                const tierUpper = sub.tier.toUpperCase();
                const lang = user.language || 'en';
                this.notificationsService.sendToUser(user.id, (l) => ni18n.trialReminderTitle(l), (l) => ni18n.trialReminderBody(l, { tier: tierUpper }), { type: 'trial_reminder' }).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TrialReminderCron.sendToUser#t1'));
                const subject = ni18n.trialReminderEmailSubject(lang);
                const html = ni18n.trialReminderEmailHtml(lang, user.name, { tier: tierUpper });
                this.mailService.sendMail(user.email, subject, html).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TrialReminderCron.sendMail#t1'));
            }
        }
        const in3Pages = (0, paginate_1.paginateById)((cursor) => this.prisma.subscription.findMany({
            where: {
                status: 'trialing',
                trialEnd: { gte: in3Start, lt: in3End },
            },
            include: {
                user: { select: { id: true, name: true, email: true, language: true } },
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        let in3Count = 0;
        for await (const expiringIn3 of in3Pages) {
            in3Count += expiringIn3.length;
            for (const sub of expiringIn3) {
                const { user } = sub;
                if (!user)
                    continue;
                const tierUpper = sub.tier.toUpperCase();
                const lang = user.language || 'en';
                this.notificationsService.sendToUser(user.id, (l) => ni18n.trialReminderIn3Title(l), (l) => ni18n.trialReminderIn3Body(l, { tier: tierUpper }), { type: 'trial_reminder' }).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TrialReminderCron.sendToUser#t3'));
                const subject = ni18n.trialReminderIn3EmailSubject(lang);
                const html = ni18n.trialReminderIn3EmailHtml(lang, user.name, { tier: tierUpper });
                this.mailService.sendMail(user.email, subject, html).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'TrialReminderCron.sendMail#t3'));
            }
        }
        this.logger.log(`Found ${tomorrowCount} trials expiring tomorrow, ${in3Count} expiring in 3 days`);
    }
};
exports.TrialReminderCron = TrialReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 10 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], TrialReminderCron.prototype, "handleTrialReminder", null);
exports.TrialReminderCron = TrialReminderCron = TrialReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        mail_service_1.MailService])
], TrialReminderCron);
//# sourceMappingURL=trial-reminder.cron.js.map