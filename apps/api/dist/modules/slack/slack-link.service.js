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
var SlackLinkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackLinkService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const bot_link_code_1 = require("../../common/utils/bot-link-code");
let SlackLinkService = SlackLinkService_1 = class SlackLinkService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(SlackLinkService_1.name);
    }
    async generateCode(userId, accountId) {
        await this.prisma.slackLinkCode.updateMany({
            where: { userId, usedAt: null },
            data: { usedAt: new Date() },
        });
        const code = (0, bot_link_code_1.generateLinkCode)();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        await this.prisma.slackLinkCode.create({ data: { userId, accountId, code, expiresAt } });
        return { code, expiresAt };
    }
    async redeemCode(code, slackUserId, slackTeamId, profileName) {
        if (!(await (0, bot_link_code_1.linkAttemptAllowed)(this.cache, 'slack', slackUserId))) {
            return { success: false, error: bot_link_code_1.LINK_TOO_MANY_ATTEMPTS };
        }
        const linkCode = await this.prisma.slackLinkCode.findFirst({
            where: {
                code: (0, bot_link_code_1.normalizeLinkCode)(code),
                usedAt: null,
                expiresAt: { gt: new Date() },
            },
        });
        if (!linkCode) {
            return { success: false, error: bot_link_code_1.LINK_INVALID_CODE };
        }
        const claimed = await this.prisma.slackLinkCode.updateMany({
            where: { id: linkCode.id, usedAt: null },
            data: { usedAt: new Date() },
        });
        if (claimed.count === 0) {
            return { success: false, error: bot_link_code_1.LINK_INVALID_CODE };
        }
        await this.prisma.slackLink.upsert({
            where: { slackUserId },
            create: {
                slackUserId,
                slackTeamId,
                slackProfileName: profileName || null,
                userId: linkCode.userId,
                defaultAccountId: linkCode.accountId,
                isActive: true,
            },
            update: {
                slackTeamId,
                slackProfileName: profileName || null,
                userId: linkCode.userId,
                defaultAccountId: linkCode.accountId,
                isActive: true,
                conversationId: null,
            },
        });
        await this.prisma.slackLink.deleteMany({
            where: { userId: linkCode.userId, slackUserId: { not: slackUserId } },
        });
        this.logger.log(`Slack ${slackUserId} linked to app user ${linkCode.userId}`);
        return { success: true };
    }
    async getLink(slackUserId) {
        const link = await this.prisma.slackLink.findUnique({
            where: { slackUserId, isActive: true },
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
        return this.prisma.slackLink.findUnique({
            where: { userId, isActive: true },
        });
    }
    async unlinkBySlackId(slackUserId) {
        const link = await this.prisma.slackLink.findUnique({ where: { slackUserId } });
        if (!link)
            return false;
        await this.prisma.slackLink.update({
            where: { slackUserId },
            data: { isActive: false },
        });
        return true;
    }
    async unlinkByUserId(userId) {
        const link = await this.prisma.slackLink.findUnique({ where: { userId } });
        if (!link)
            return false;
        await this.prisma.slackLink.update({
            where: { userId },
            data: { isActive: false },
        });
        return true;
    }
    async updateDefaultAccount(slackUserId, accountId) {
        await this.prisma.slackLink.update({
            where: { slackUserId },
            data: { defaultAccountId: accountId, conversationId: null },
        });
    }
    async updateConversationId(slackUserId, conversationId) {
        await this.prisma.slackLink.update({
            where: { slackUserId },
            data: { conversationId },
        });
    }
    async resetConversation(slackUserId) {
        await this.prisma.slackLink.update({
            where: { slackUserId },
            data: { conversationId: null },
        });
    }
    async updateLastInbound(slackUserId) {
        this.prisma.slackLink
            .update({
            where: { slackUserId },
            data: { lastInboundAt: new Date() },
        })
            .catch(() => {
        });
    }
};
exports.SlackLinkService = SlackLinkService;
exports.SlackLinkService = SlackLinkService = SlackLinkService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], SlackLinkService);
//# sourceMappingURL=slack-link.service.js.map