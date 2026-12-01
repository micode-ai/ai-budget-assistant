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
var SupportEmailCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportEmailCron = exports.SUPPORT_EMAIL_DELAY_MS = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const paginate_1 = require("../../common/utils/paginate");
const support_email_service_1 = require("./support-email.service");
const BATCH_SIZE = 200;
const HOUR_MS = 60 * 60 * 1000;
exports.SUPPORT_EMAIL_DELAY_MS = 12 * HOUR_MS;
let SupportEmailCron = SupportEmailCron_1 = class SupportEmailCron {
    constructor(prisma, email) {
        this.prisma = prisma;
        this.email = email;
        this.logger = new common_1.Logger(SupportEmailCron_1.name);
    }
    async handleUnreadReplyEmails(now = new Date()) {
        const cutoff = new Date(now.getTime() - exports.SUPPORT_EMAIL_DELAY_MS);
        let sent = 0;
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.supportThread.findMany({
            where: {
                userUnreadCount: { gt: 0 },
                lastEmailedAt: null,
                emailEnabled: true,
                muted: false,
                firstUnreadReplyAt: { lte: cutoff },
                ...(cursor ? { id: { gt: cursor } } : {}),
                user: { isActive: true, email: { not: '' } },
            },
            select: { id: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
        }), BATCH_SIZE);
        for await (const threads of pages) {
            for (const thread of threads) {
                try {
                    if (await this.email.sendUnreadReplyEmail(thread.id, cutoff, now))
                        sent++;
                }
                catch (e) {
                    this.logger.warn(`SupportEmailCron.sendUnreadReplyEmail failed for ${thread.id}: ${e}`);
                }
            }
        }
        this.logger.log(`Support reply e-mail cron complete. Sent ${sent} e-mails.`);
        return sent;
    }
};
exports.SupportEmailCron = SupportEmailCron;
__decorate([
    (0, schedule_1.Cron)('15 * * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], SupportEmailCron.prototype, "handleUnreadReplyEmails", null);
exports.SupportEmailCron = SupportEmailCron = SupportEmailCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        support_email_service_1.SupportEmailService])
], SupportEmailCron);
//# sourceMappingURL=support-email.cron.js.map