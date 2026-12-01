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
var SupportService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportService = void 0;
exports.toSupportMessageView = toSupportMessageView;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const admin_gateway_1 = require("../admin/admin.gateway");
const support_translation_service_1 = require("./support-translation.service");
const support_forwarder_1 = require("./support-forwarder");
const support_unread_1 = require("./support-unread");
const SEND_LIMIT = 10;
const SEND_WINDOW_MS = 24 * 60 * 60 * 1000;
function toSupportMessageView(m) {
    return {
        id: m.id,
        author: m.author,
        body: m.body,
        bodyLang: m.bodyLang,
        translatedBody: m.translatedBody,
        translatedLang: m.translatedLang,
        readAt: m.readAt ? m.readAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
    };
}
let SupportService = SupportService_1 = class SupportService {
    constructor(prisma, cache, config, translation, adminGateway, forwarder) {
        this.prisma = prisma;
        this.cache = cache;
        this.config = config;
        this.translation = translation;
        this.adminGateway = adminGateway;
        this.forwarder = forwarder;
        this.logger = new common_1.Logger(SupportService_1.name);
    }
    async getThreadForUser(userId, before, limit = 50) {
        const thread = await this.prisma.supportThread.findUnique({ where: { userId } });
        if (!thread)
            return { id: null, autoTranslate: true, userUnreadCount: 0, messages: [], hasMore: false };
        const beforeDate = before ? new Date(before) : null;
        const rows = await this.prisma.supportMessage.findMany({
            where: {
                threadId: thread.id,
                ...(beforeDate && !isNaN(beforeDate.getTime()) ? { createdAt: { lt: beforeDate } } : {}),
            },
            orderBy: { createdAt: 'desc' },
            take: limit + 1,
        });
        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit).reverse();
        return {
            id: thread.id,
            autoTranslate: thread.autoTranslate,
            userUnreadCount: thread.userUnreadCount,
            messages: page.map(toSupportMessageView),
            hasMore,
        };
    }
    async sendUserMessage(userId, dto) {
        let count;
        try {
            count = await this.cache.incrementWindow(`support:send:${userId}`, SEND_WINDOW_MS);
        }
        catch (err) {
            this.logger.warn(`Support rate limiter unavailable: ${err.message}`);
            throw new common_1.ServiceUnavailableException('Please try again later');
        }
        if (count > SEND_LIMIT) {
            throw new common_1.HttpException('Too many messages, try again tomorrow', common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
        const thread = await this.getOrCreateThread(userId, { status: 'open' });
        const developerLang = this.config.get('SUPPORT_DEVELOPER_LANGUAGE') || 'ru';
        const { detectedLang, translation } = await this.translation.translate(dto.body, developerLang, userId);
        const muted = thread.muted;
        const [message] = await this.prisma.$transaction([
            this.prisma.supportMessage.create({
                data: {
                    threadId: thread.id,
                    author: 'user',
                    body: dto.body,
                    bodyLang: detectedLang,
                    translatedBody: translation,
                    translatedLang: translation ? developerLang : null,
                    context: dto.context,
                    via: 'app',
                },
            }),
            this.prisma.supportThread.update({
                where: { id: thread.id },
                data: { lastMessageAt: new Date(), ...(muted ? {} : { developerUnreadCount: { increment: 1 } }) },
            }),
        ]);
        if (!muted)
            this.notifyDeveloper(message, thread, userId);
        return toSupportMessageView(message);
    }
    async markReadByUser(userId) {
        await this.prisma.supportThread.updateMany({ where: { userId }, data: { userUnreadCount: 0, firstUnreadReplyAt: null, lastEmailedAt: null } });
    }
    async setAutoTranslate(userId, value) {
        await this.getOrCreateThread(userId, { autoTranslate: value });
    }
    async getOrCreateThread(userId, update) {
        try {
            return await this.prisma.supportThread.upsert({
                where: { userId },
                create: { userId, status: 'open', ...update },
                update,
            });
        }
        catch (err) {
            if (err.code !== 'P2002')
                throw err;
            const existing = await this.prisma.supportThread.findUnique({ where: { userId } });
            if (!existing)
                throw err;
            return existing;
        }
    }
    notifyDeveloper(message, thread, userId) {
        const forwarder = this.forwarder;
        if (forwarder) {
            void this.prisma.user
                .findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, language: true } })
                .then((user) => (user ? forwarder.forwardUserMessage(message, thread, user) : undefined))
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SupportService.forwardUserMessage'));
        }
        const gateway = this.adminGateway;
        if (gateway) {
            void (async () => {
                gateway.emitSupportMessage({ threadId: thread.id, messageId: message.id, author: 'user' });
                gateway.emitSupportUnread({ total: await (0, support_unread_1.developerUnreadTotal)(this.prisma) });
            })().catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SupportService.emitAdminEvents'));
        }
    }
};
exports.SupportService = SupportService;
exports.SupportService = SupportService = SupportService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Optional)()),
    __param(4, (0, common_1.Inject)((0, common_1.forwardRef)(() => admin_gateway_1.AdminGateway))),
    __param(5, (0, common_1.Optional)()),
    __param(5, (0, common_1.Inject)(support_forwarder_1.SUPPORT_FORWARDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        config_1.ConfigService,
        support_translation_service_1.SupportTranslationService, Object, Object])
], SupportService);
//# sourceMappingURL=support.service.js.map