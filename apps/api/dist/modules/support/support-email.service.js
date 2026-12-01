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
var SupportEmailService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportEmailService = exports.SUPPORT_EMAIL_CTA_URL = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const email_unsubscribe_1 = require("../mail/email-unsubscribe");
exports.SUPPORT_EMAIL_CTA_URL = 'https://app.ai-budget.pl/support?src=email&loc=support_reply';
let SupportEmailService = SupportEmailService_1 = class SupportEmailService {
    constructor(prisma, mail, config) {
        this.prisma = prisma;
        this.mail = mail;
        this.config = config;
        this.logger = new common_1.Logger(SupportEmailService_1.name);
    }
    async sendUnreadReplyEmail(threadId, olderThan, now = new Date()) {
        const secret = this.config.get('JWT_SECRET');
        if (!secret) {
            this.logger.warn('JWT_SECRET unset - support reply e-mail skipped (cannot sign the unsubscribe link)');
            return false;
        }
        const claim = await this.prisma.supportThread.updateMany({
            where: {
                id: threadId,
                userUnreadCount: { gt: 0 },
                lastEmailedAt: null,
                emailEnabled: true,
                muted: false,
                user: { isActive: true, email: { not: '' } },
                ...(olderThan ? { firstUnreadReplyAt: { lte: olderThan } } : {}),
            },
            data: { lastEmailedAt: now },
        });
        if (claim.count === 0)
            return false;
        try {
            const thread = await this.prisma.supportThread.findUnique({
                where: { id: threadId },
                select: {
                    id: true,
                    userId: true,
                    userUnreadCount: true,
                    user: { select: { id: true, email: true, name: true, language: true } },
                },
            });
            if (!thread)
                throw new Error(`thread ${threadId} vanished after claim`);
            const rows = await this.prisma.supportMessage.findMany({
                where: { threadId, author: 'developer' },
                orderBy: { createdAt: 'desc' },
                take: thread.userUnreadCount,
                select: { body: true, translatedBody: true, createdAt: true },
            });
            const replies = rows
                .reverse()
                .map((m) => (m.translatedBody ? { text: m.translatedBody, original: m.body } : { text: m.body, original: null }));
            const baseUrl = process.env.APP_PUBLIC_URL || 'https://api.ai-budget.pl';
            const ok = await this.mail.sendSupportReplyEmail({
                to: thread.user.email,
                lang: thread.user.language,
                name: thread.user.name,
                replies,
                ctaUrl: exports.SUPPORT_EMAIL_CTA_URL,
                unsubscribeUrl: (0, email_unsubscribe_1.buildSupportUnsubscribeUrl)(baseUrl, thread.userId, secret),
            });
            if (!ok)
                await this.release(threadId, now);
            return ok;
        }
        catch (err) {
            await this.release(threadId, now);
            throw err;
        }
    }
    async release(threadId, claimedAt) {
        await this.prisma.supportThread
            .updateMany({ where: { id: threadId, lastEmailedAt: claimedAt }, data: { lastEmailedAt: null } })
            .catch((e) => this.logger.warn(`SupportEmailService.release failed for ${threadId}: ${e}`));
    }
};
exports.SupportEmailService = SupportEmailService;
exports.SupportEmailService = SupportEmailService = SupportEmailService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService,
        config_1.ConfigService])
], SupportEmailService);
//# sourceMappingURL=support-email.service.js.map