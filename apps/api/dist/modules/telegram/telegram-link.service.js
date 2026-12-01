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
var TelegramLinkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramLinkService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const bot_link_code_1 = require("../../common/utils/bot-link-code");
let TelegramLinkService = TelegramLinkService_1 = class TelegramLinkService {
    constructor(prisma, config, cache) {
        this.prisma = prisma;
        this.config = config;
        this.cache = cache;
        this.logger = new common_1.Logger(TelegramLinkService_1.name);
    }
    async generateCode(userId, accountId) {
        await this.prisma.telegramLinkCode.updateMany({
            where: { userId, usedAt: null },
            data: { usedAt: new Date() },
        });
        const code = (0, bot_link_code_1.generateLinkCode)();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        await this.prisma.telegramLinkCode.create({
            data: { userId, accountId, code, expiresAt },
        });
        const botUsername = this.config.get('TELEGRAM_BOT_USERNAME') || '';
        return { code, expiresAt, botUsername };
    }
    async redeemCode(code, telegramUserId, telegramUsername) {
        if (!(await (0, bot_link_code_1.linkAttemptAllowed)(this.cache, 'telegram', telegramUserId))) {
            return { success: false, error: bot_link_code_1.LINK_TOO_MANY_ATTEMPTS };
        }
        const linkCode = await this.prisma.telegramLinkCode.findFirst({
            where: {
                code: (0, bot_link_code_1.normalizeLinkCode)(code),
                usedAt: null,
                expiresAt: { gt: new Date() },
            },
        });
        if (!linkCode) {
            return { success: false, error: bot_link_code_1.LINK_INVALID_CODE };
        }
        const claimed = await this.prisma.telegramLinkCode.updateMany({
            where: { id: linkCode.id, usedAt: null },
            data: { usedAt: new Date() },
        });
        if (claimed.count === 0) {
            return { success: false, error: bot_link_code_1.LINK_INVALID_CODE };
        }
        await this.prisma.telegramLink.upsert({
            where: { telegramUserId },
            create: {
                telegramUserId,
                telegramUsername: telegramUsername || null,
                userId: linkCode.userId,
                defaultAccountId: linkCode.accountId,
                isActive: true,
            },
            update: {
                telegramUsername: telegramUsername || null,
                userId: linkCode.userId,
                defaultAccountId: linkCode.accountId,
                isActive: true,
                conversationId: null,
            },
        });
        await this.prisma.telegramLink.deleteMany({
            where: {
                userId: linkCode.userId,
                telegramUserId: { not: telegramUserId },
            },
        });
        this.logger.log(`Telegram user ${telegramUserId} linked to app user ${linkCode.userId}`);
        return { success: true };
    }
    async getLink(telegramUserId) {
        const link = await this.prisma.telegramLink.findUnique({
            where: { telegramUserId, isActive: true },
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
        return this.prisma.telegramLink.findUnique({
            where: { userId, isActive: true },
        });
    }
    async unlinkByTelegramId(telegramUserId) {
        const link = await this.prisma.telegramLink.findUnique({ where: { telegramUserId } });
        if (!link)
            return false;
        await this.prisma.telegramLink.update({
            where: { telegramUserId },
            data: { isActive: false },
        });
        return true;
    }
    async unlinkByUserId(userId) {
        const link = await this.prisma.telegramLink.findUnique({ where: { userId } });
        if (!link)
            return false;
        await this.prisma.telegramLink.update({
            where: { userId },
            data: { isActive: false },
        });
        return true;
    }
    async updateDefaultAccount(telegramUserId, accountId) {
        await this.prisma.telegramLink.update({
            where: { telegramUserId },
            data: { defaultAccountId: accountId, conversationId: null },
        });
    }
    async updateConversationId(telegramUserId, conversationId) {
        await this.prisma.telegramLink.update({
            where: { telegramUserId },
            data: { conversationId },
        });
    }
    async resetConversation(telegramUserId) {
        await this.prisma.telegramLink.update({
            where: { telegramUserId },
            data: { conversationId: null },
        });
    }
};
exports.TelegramLinkService = TelegramLinkService;
exports.TelegramLinkService = TelegramLinkService = TelegramLinkService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        cache_service_1.CacheService])
], TelegramLinkService);
//# sourceMappingURL=telegram-link.service.js.map