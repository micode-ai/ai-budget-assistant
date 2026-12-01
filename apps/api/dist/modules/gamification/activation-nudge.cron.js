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
var ActivationNudgeCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivationNudgeCron = exports.ACTIVATION_EMAIL_CTA_URL = void 0;
exports.activationNudgeWindow = activationNudgeWindow;
exports.activationEmailWindow = activationEmailWindow;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const mail_service_1 = require("../mail/mail.service");
const email_unsubscribe_1 = require("../mail/email-unsubscribe");
const BATCH_SIZE = 500;
const HOUR_MS = 60 * 60 * 1000;
function activationNudgeWindow(now) {
    return {
        gte: new Date(now.getTime() - 48 * HOUR_MS),
        lt: new Date(now.getTime() - 24 * HOUR_MS),
    };
}
function activationEmailWindow(now) {
    return {
        gte: new Date(now.getTime() - 96 * HOUR_MS),
        lt: new Date(now.getTime() - 72 * HOUR_MS),
    };
}
exports.ACTIVATION_EMAIL_CTA_URL = 'https://app.ai-budget.pl/?src=email&loc=activation';
let ActivationNudgeCron = ActivationNudgeCron_1 = class ActivationNudgeCron {
    constructor(prisma, notificationsService, mailService, config) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.mailService = mailService;
        this.config = config;
        this.logger = new common_1.Logger(ActivationNudgeCron_1.name);
    }
    async handleActivationNudges(now = new Date()) {
        const window = activationNudgeWindow(now);
        let sent = 0;
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.user.findMany({
            where: {
                createdAt: window,
                isActive: true,
                notifyTrackingGap: true,
                pushToken: { not: null },
                expenses: { none: { isDeleted: false } },
                incomes: { none: { isDeleted: false } },
            },
            select: { id: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const users of pages) {
            for (const user of users) {
                this.notificationsService
                    .sendToUser(user.id, (lang) => ni18n.activationNudgeTitle(lang), (lang) => ni18n.activationNudgeBody(lang), {}, 'activation_nudge')
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ActivationNudgeCron.sendToUser'));
                sent++;
            }
        }
        this.logger.log(`Activation nudge cron complete. Queued ${sent} notifications.`);
        return sent;
    }
    async handleActivationEmails(now = new Date()) {
        const secret = this.config.get('JWT_SECRET');
        if (!secret) {
            this.logger.warn('JWT_SECRET unset — activation e-mails skipped (no way to sign the unsubscribe link)');
            return 0;
        }
        const baseUrl = process.env.APP_PUBLIC_URL || 'https://api.ai-budget.pl';
        const window = activationEmailWindow(now);
        let sent = 0;
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.user.findMany({
            where: {
                createdAt: window,
                isActive: true,
                onboardingEmailsEnabled: true,
                expenses: { none: { isDeleted: false } },
                incomes: { none: { isDeleted: false } },
            },
            select: { id: true, email: true, name: true, language: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const users of pages) {
            for (const user of users) {
                try {
                    const ok = await this.mailService.sendActivationEmail({
                        to: user.email,
                        lang: user.language,
                        name: user.name,
                        ctaUrl: exports.ACTIVATION_EMAIL_CTA_URL,
                        unsubscribeUrl: (0, email_unsubscribe_1.buildUnsubscribeUrl)(baseUrl, user.id, secret),
                    });
                    if (ok)
                        sent++;
                }
                catch (e) {
                    this.logger.warn(`ActivationNudgeCron.sendActivationEmail failed for ${user.id}: ${e}`);
                }
            }
        }
        this.logger.log(`Activation e-mail cron complete. Sent ${sent} e-mails.`);
        return sent;
    }
};
exports.ActivationNudgeCron = ActivationNudgeCron;
__decorate([
    (0, schedule_1.Cron)('0 17 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], ActivationNudgeCron.prototype, "handleActivationNudges", null);
__decorate([
    (0, schedule_1.Cron)('30 17 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], ActivationNudgeCron.prototype, "handleActivationEmails", null);
exports.ActivationNudgeCron = ActivationNudgeCron = ActivationNudgeCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        mail_service_1.MailService,
        config_1.ConfigService])
], ActivationNudgeCron);
//# sourceMappingURL=activation-nudge.cron.js.map