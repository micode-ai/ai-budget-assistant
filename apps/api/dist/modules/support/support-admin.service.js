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
var SupportAdminService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportAdminService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const admin_gateway_1 = require("../admin/admin.gateway");
const notifications_service_1 = require("../notifications/notifications.service");
const support_translation_service_1 = require("./support-translation.service");
const support_i18n_1 = require("./support-i18n");
const support_unread_1 = require("./support-unread");
const support_service_1 = require("./support.service");
const PUSH_BODY_MAX = 120;
function userLang(lang) {
    return lang && lang.trim() ? lang : 'en';
}
function toAdminMessageView(m) {
    return {
        ...(0, support_service_1.toSupportMessageView)(m),
        via: m.via,
        context: m.context ?? null,
    };
}
let SupportAdminService = SupportAdminService_1 = class SupportAdminService {
    constructor(prisma, config, translation, notifications, adminGateway, supportEmail) {
        this.prisma = prisma;
        this.config = config;
        this.translation = translation;
        this.notifications = notifications;
        this.adminGateway = adminGateway;
        this.supportEmail = supportEmail;
        this.logger = new common_1.Logger(SupportAdminService_1.name);
    }
    async listThreads(filter) {
        const where = filter === 'muted'
            ? { muted: true, messages: { some: {} } }
            : { muted: false, status: filter, messages: { some: {} } };
        const rows = await this.prisma.supportThread.findMany({
            where,
            include: {
                user: { select: { id: true, name: true, email: true, language: true, isActive: true } },
                messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true } },
            },
            orderBy: { lastMessageAt: 'desc' },
        });
        const summaries = rows.map((r) => ({ unread: r.developerUnreadCount > 0, row: r }));
        summaries.sort((a, b) => Number(b.unread) - Number(a.unread) || b.row.lastMessageAt.getTime() - a.row.lastMessageAt.getTime());
        return summaries.map((s) => this.toSummary(s.row));
    }
    async getThread(threadId) {
        let thread = await this.loadThread(threadId);
        if (!thread.muted) {
            const readAt = new Date();
            const hadUnread = thread.developerUnreadCount > 0;
            const [, updated] = await this.prisma.$transaction([
                this.prisma.supportMessage.updateMany({ where: { threadId, author: 'user', readAt: null }, data: { readAt } }),
                this.prisma.supportThread.update({ where: { id: threadId }, data: { developerUnreadCount: 0 } }),
            ]);
            thread = { ...thread, developerUnreadCount: updated?.developerUnreadCount ?? 0 };
            if (hadUnread)
                this.emitUnread();
        }
        const messages = await this.prisma.supportMessage.findMany({ where: { threadId }, orderBy: { createdAt: 'asc' } });
        return { summary: this.toSummary(thread), messages: messages.map(toAdminMessageView) };
    }
    async reply(threadId, body, via) {
        const thread = await this.loadThread(threadId);
        if (thread.user.isActive === false)
            throw new common_1.ConflictException('user_inactive');
        const lang = userLang(thread.user.language);
        const { detectedLang, translation } = await this.translation.translate(body, lang, thread.userId);
        const ops = [
            this.prisma.supportMessage.create({
                data: {
                    threadId,
                    author: 'developer',
                    body,
                    bodyLang: detectedLang,
                    translatedBody: translation,
                    translatedLang: translation ? lang : null,
                    via,
                },
            }),
            this.prisma.supportThread.update({
                where: { id: threadId },
                data: {
                    status: 'open',
                    lastMessageAt: new Date(),
                    userUnreadCount: { increment: 1 },
                    ...(thread.muted ? {} : { developerUnreadCount: 0 }),
                },
            }),
            this.prisma.supportThread.updateMany({ where: { id: threadId, firstUnreadReplyAt: null }, data: { firstUnreadReplyAt: new Date() } }),
            ...(thread.muted
                ? []
                : [this.prisma.supportMessage.updateMany({ where: { threadId, author: 'user', readAt: null }, data: { readAt: new Date() } })]),
        ];
        const [message] = (await this.prisma.$transaction(ops));
        const pushBody = (message.translatedBody ?? message.body).slice(0, PUSH_BODY_MAX);
        void this.notifications
            .sendToUser(thread.userId, (l) => (0, support_i18n_1.supportReplyTitle)(l), () => pushBody, { threadId }, 'support_reply')
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SupportAdminService.pushReply'));
        if (!thread.user.pushToken && this.supportEmail) {
            void this.supportEmail
                .sendUnreadReplyEmail(threadId)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SupportAdminService.emailReply'));
        }
        this.adminGateway?.emitSupportMessage({ threadId, messageId: message.id, author: 'developer' });
        this.emitUnread();
        return toAdminMessageView(message);
    }
    async updateThread(threadId, dto) {
        await this.loadThread(threadId);
        const data = {};
        if (dto.status !== undefined)
            data.status = dto.status;
        if (dto.muted !== undefined)
            data.muted = dto.muted;
        await this.prisma.supportThread.update({ where: { id: threadId }, data });
        this.emitUnread();
        return this.toSummary(await this.loadThread(threadId));
    }
    async retranslate(messageId) {
        const message = await this.prisma.supportMessage.findUnique({
            where: { id: messageId },
            include: { thread: { include: { user: { select: { id: true, name: true, email: true, language: true, isActive: true } } } } },
        });
        if (!message)
            throw new common_1.NotFoundException('Message not found');
        const target = message.author === 'user'
            ? this.config.get('SUPPORT_DEVELOPER_LANGUAGE') || 'ru'
            : userLang(message.thread.user.language);
        const { detectedLang, translation } = await this.translation.translate(message.body, target, message.thread.userId);
        const updated = await this.prisma.supportMessage.update({
            where: { id: messageId },
            data: {
                bodyLang: detectedLang,
                translatedBody: translation,
                translatedLang: translation ? target : null,
            },
        });
        return toAdminMessageView(updated);
    }
    unreadTotal() {
        return (0, support_unread_1.developerUnreadTotal)(this.prisma);
    }
    async loadThread(threadId) {
        const thread = await this.prisma.supportThread.findUnique({
            where: { id: threadId },
            include: {
                user: { select: { id: true, name: true, email: true, language: true, isActive: true, pushToken: true } },
                messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true } },
            },
        });
        if (!thread)
            throw new common_1.NotFoundException('Thread not found');
        return thread;
    }
    toSummary(t) {
        return {
            id: t.id,
            userId: t.userId,
            userName: t.user.name,
            userEmail: t.user.email,
            userLanguage: t.user.language,
            status: t.status,
            muted: t.muted,
            developerUnreadCount: t.developerUnreadCount,
            lastMessageAt: t.lastMessageAt.toISOString(),
            lastMessagePreview: (t.messages?.[0]?.body ?? '').slice(0, 120),
        };
    }
    emitUnread() {
        const gateway = this.adminGateway;
        if (!gateway)
            return;
        void (0, support_unread_1.developerUnreadTotal)(this.prisma)
            .then((total) => gateway.emitSupportUnread({ total }))
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SupportAdminService.emitUnread'));
    }
};
exports.SupportAdminService = SupportAdminService;
exports.SupportAdminService = SupportAdminService = SupportAdminService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Optional)()),
    __param(4, (0, common_1.Inject)((0, common_1.forwardRef)(() => admin_gateway_1.AdminGateway))),
    __param(5, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        support_translation_service_1.SupportTranslationService,
        notifications_service_1.NotificationsService, Object, Object])
], SupportAdminService);
//# sourceMappingURL=support-admin.service.js.map