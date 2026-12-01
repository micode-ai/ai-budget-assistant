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
var WhatsAppLinkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppLinkService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const bot_link_code_1 = require("../../common/utils/bot-link-code");
let WhatsAppLinkService = WhatsAppLinkService_1 = class WhatsAppLinkService {
    constructor(prisma, config, cache) {
        this.prisma = prisma;
        this.config = config;
        this.cache = cache;
        this.logger = new common_1.Logger(WhatsAppLinkService_1.name);
    }
    async generateCode(userId, accountId) {
        await this.prisma.whatsAppLinkCode.updateMany({
            where: { userId, usedAt: null },
            data: { usedAt: new Date() },
        });
        const code = (0, bot_link_code_1.generateLinkCode)();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        await this.prisma.whatsAppLinkCode.create({
            data: { userId, accountId, code, expiresAt },
        });
        const waPhoneNumber = this.config.get('WHATSAPP_BUSINESS_PHONE_NUMBER') || '';
        return { code, expiresAt, waPhoneNumber };
    }
    async redeemCode(code, waPhoneNumber, waProfileName) {
        if (!(await (0, bot_link_code_1.linkAttemptAllowed)(this.cache, 'whatsapp', waPhoneNumber))) {
            return { success: false, error: bot_link_code_1.LINK_TOO_MANY_ATTEMPTS };
        }
        const linkCode = await this.prisma.whatsAppLinkCode.findFirst({
            where: {
                code: (0, bot_link_code_1.normalizeLinkCode)(code),
                usedAt: null,
                expiresAt: { gt: new Date() },
            },
        });
        if (!linkCode) {
            return { success: false, error: bot_link_code_1.LINK_INVALID_CODE };
        }
        const claimed = await this.prisma.whatsAppLinkCode.updateMany({
            where: { id: linkCode.id, usedAt: null },
            data: { usedAt: new Date() },
        });
        if (claimed.count === 0) {
            return { success: false, error: bot_link_code_1.LINK_INVALID_CODE };
        }
        await this.prisma.whatsAppLink.upsert({
            where: { waPhoneNumber },
            create: {
                waPhoneNumber,
                waProfileName: waProfileName || null,
                userId: linkCode.userId,
                defaultAccountId: linkCode.accountId,
                isActive: true,
            },
            update: {
                waProfileName: waProfileName || null,
                userId: linkCode.userId,
                defaultAccountId: linkCode.accountId,
                isActive: true,
                conversationId: null,
            },
        });
        await this.prisma.whatsAppLink.deleteMany({
            where: {
                userId: linkCode.userId,
                waPhoneNumber: { not: waPhoneNumber },
            },
        });
        this.logger.log(`WhatsApp ${waPhoneNumber} linked to app user ${linkCode.userId}`);
        return { success: true };
    }
    async getLink(waPhoneNumber) {
        const link = await this.prisma.whatsAppLink.findUnique({
            where: { waPhoneNumber, isActive: true },
            include: {
                user: { select: { id: true, name: true, currencyCode: true, language: true } },
                account: { select: { id: true, name: true, currencyCode: true } },
            },
        });
        if (!link)
            return null;
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: link.defaultAccountId, userId: link.userId } },
            select: { role: true },
        });
        const accountCount = await this.prisma.accountMember.count({ where: { userId: link.userId } });
        return {
            ...link,
            accountRole: (membership?.role ?? 'owner'),
            multiAccount: accountCount > 1,
        };
    }
    async getLinkByUserId(userId) {
        return this.prisma.whatsAppLink.findUnique({
            where: { userId, isActive: true },
        });
    }
    async unlinkByPhoneNumber(waPhoneNumber) {
        const link = await this.prisma.whatsAppLink.findUnique({ where: { waPhoneNumber } });
        if (!link)
            return false;
        await this.prisma.whatsAppLink.update({
            where: { waPhoneNumber },
            data: { isActive: false },
        });
        return true;
    }
    async unlinkByUserId(userId) {
        const link = await this.prisma.whatsAppLink.findUnique({ where: { userId } });
        if (!link)
            return false;
        await this.prisma.whatsAppLink.update({
            where: { userId },
            data: { isActive: false },
        });
        return true;
    }
    async updateDefaultAccount(waPhoneNumber, accountId) {
        await this.prisma.whatsAppLink.update({
            where: { waPhoneNumber },
            data: { defaultAccountId: accountId, conversationId: null },
        });
    }
    async updateConversationId(waPhoneNumber, conversationId) {
        await this.prisma.whatsAppLink.update({
            where: { waPhoneNumber },
            data: { conversationId },
        });
    }
    async resetConversation(waPhoneNumber) {
        await this.prisma.whatsAppLink.update({
            where: { waPhoneNumber },
            data: { conversationId: null },
        });
    }
    async updateLastInbound(waPhoneNumber) {
        this.prisma.whatsAppLink
            .update({
            where: { waPhoneNumber },
            data: { lastInboundAt: new Date() },
        })
            .catch(() => {
        });
    }
};
exports.WhatsAppLinkService = WhatsAppLinkService;
exports.WhatsAppLinkService = WhatsAppLinkService = WhatsAppLinkService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        cache_service_1.CacheService])
], WhatsAppLinkService);
//# sourceMappingURL=whatsapp-link.service.js.map