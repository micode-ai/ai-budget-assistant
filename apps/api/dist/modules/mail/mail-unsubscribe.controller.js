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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MailUnsubscribeController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const email_unsubscribe_1 = require("./email-unsubscribe");
const onboarding_email_i18n_1 = require("./onboarding-email-i18n");
const support_email_i18n_1 = require("../support/support-email-i18n");
function escapeHtml(v) {
    return String(v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function unsubscribedPage(title, body) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title></head><body style="margin:0;background:#F8FAFB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><div style="max-width:440px;margin:64px auto;padding:32px;background:#fff;border-radius:12px;text-align:center;"><h1 style="margin:0 0 12px;color:#1A1D26;font-size:20px;">${escapeHtml(title)}</h1><p style="margin:0;color:#5E6272;font-size:15px;line-height:1.5;">${escapeHtml(body)}</p></div></body></html>`;
}
let MailUnsubscribeController = class MailUnsubscribeController {
    constructor(prisma, config) {
        this.prisma = prisma;
        this.config = config;
    }
    async unsubscribeLink(userId, token) {
        const lang = await this.unsubscribe(userId, token);
        const copy = (0, onboarding_email_i18n_1.onboardingEmailCopy)(lang);
        return unsubscribedPage(copy.unsubscribedTitle, copy.unsubscribedBody);
    }
    async oneClick(userId, token) {
        await this.unsubscribe(userId, token);
        return { ok: true };
    }
    async supportUnsubscribeLink(userId, token) {
        const lang = await this.unsubscribeSupport(userId, token);
        const copy = (0, support_email_i18n_1.supportEmailCopy)(lang);
        return unsubscribedPage(copy.unsubscribedTitle, copy.unsubscribedBody);
    }
    async supportOneClick(userId, token) {
        await this.unsubscribeSupport(userId, token);
        return { ok: true };
    }
    async unsubscribeSupport(userId, token) {
        const secret = this.config.get('JWT_SECRET') ?? '';
        if (!userId || !token || !(0, email_unsubscribe_1.verifySupportUnsubscribeToken)(userId, token, secret))
            return null;
        const rows = await this.prisma.supportThread.updateMany({ where: { userId }, data: { emailEnabled: false } });
        if (rows.count === 0)
            return null;
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
        return user?.language ?? null;
    }
    async unsubscribe(userId, token) {
        const secret = this.config.get('JWT_SECRET') ?? '';
        if (!userId || !token || !(0, email_unsubscribe_1.verifyUnsubscribeToken)(userId, token, secret))
            return null;
        const rows = await this.prisma.user.updateMany({
            where: { id: userId },
            data: { onboardingEmailsEnabled: false },
        });
        if (rows.count === 0)
            return null;
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
        return user?.language ?? null;
    }
};
exports.MailUnsubscribeController = MailUnsubscribeController;
__decorate([
    (0, common_1.Get)(),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    __param(0, (0, common_1.Query)('u')),
    __param(1, (0, common_1.Query)('t')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MailUnsubscribeController.prototype, "unsubscribeLink", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Query)('u')),
    __param(1, (0, common_1.Query)('t')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MailUnsubscribeController.prototype, "oneClick", null);
__decorate([
    (0, common_1.Get)('support'),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    __param(0, (0, common_1.Query)('u')),
    __param(1, (0, common_1.Query)('t')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MailUnsubscribeController.prototype, "supportUnsubscribeLink", null);
__decorate([
    (0, common_1.Post)('support'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Query)('u')),
    __param(1, (0, common_1.Query)('t')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MailUnsubscribeController.prototype, "supportOneClick", null);
exports.MailUnsubscribeController = MailUnsubscribeController = __decorate([
    (0, common_1.Controller)('mail/unsubscribe'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], MailUnsubscribeController);
//# sourceMappingURL=mail-unsubscribe.controller.js.map