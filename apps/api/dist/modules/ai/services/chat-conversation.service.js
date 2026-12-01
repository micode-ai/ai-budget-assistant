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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatConversationService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const conversation_list_1 = require("../utils/conversation-list");
let ChatConversationService = class ChatConversationService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
    }
    presenceKey(conversationId, userId) {
        return `chat:presence:${conversationId}:${userId}`;
    }
    async touchPresence(conversationId, userId) {
        await this.cache.set(this.presenceKey(conversationId, userId), new Date().toISOString(), 45);
    }
    async isPresent(conversationId, userId) {
        return (await this.cache.get(this.presenceKey(conversationId, userId))) !== null;
    }
    async getConversations(userId, accountId) {
        const where = { accountId, OR: [{ isShared: true }, { userId }] };
        const select = { id: true, title: true, isShared: true, userId: true, createdAt: true, updatedAt: true };
        const [pinned, recent] = await Promise.all([
            this.prisma.chatConversation.findMany({
                where: { ...where, pins: { some: { userId } } },
                orderBy: { updatedAt: 'desc' },
                select,
            }),
            this.prisma.chatConversation.findMany({
                where,
                orderBy: { updatedAt: 'desc' },
                take: 20,
                select,
            }),
        ]);
        const pinnedIds = new Set(pinned.map((c) => c.id));
        const merged = (0, conversation_list_1.mergeConversationLists)(pinned, recent);
        return merged.map((c) => ({
            id: c.id,
            title: c.title,
            isShared: c.isShared,
            isOwner: c.userId === userId,
            isPinned: pinnedIds.has(c.id),
            createdAt: c.createdAt,
            updatedAt: c.updatedAt,
        }));
    }
    async getConversationMessages(userId, conversationId, accountId, since) {
        const conversation = await this.prisma.chatConversation.findFirst({
            where: { id: conversationId, accountId, OR: [{ isShared: true }, { userId }] },
        });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        const members = accountId
            ? await this.prisma.accountMember.findMany({ where: { accountId }, select: { userId: true, user: { select: { name: true } } } })
            : [];
        const nameByUserId = new Map(members.map((m) => [m.userId, m.user?.name ?? null]));
        const sinceDate = since ? new Date(since) : null;
        const validSince = sinceDate && !Number.isNaN(sinceDate.getTime()) ? sinceDate : null;
        const messages = await this.prisma.chatMessage.findMany({
            where: {
                conversationId,
                role: { in: ['user', 'assistant'] },
                ...(validSince ? { createdAt: { gt: validSince } } : {}),
            },
            orderBy: { createdAt: validSince ? 'asc' : 'desc' },
            take: 50,
            select: { id: true, conversationId: true, role: true, content: true, senderUserId: true, mentionedUserIds: true, tokensUsed: true, createdAt: true },
        });
        if (!validSince)
            messages.reverse();
        return messages.map((m) => ({
            ...m,
            senderName: m.senderUserId ? nameByUserId.get(m.senderUserId) ?? null : null,
        }));
    }
    async setConversationShared(userId, conversationId, accountId, _accountRole, isShared) {
        const conversation = await this.prisma.chatConversation.findFirst({ where: { id: conversationId, accountId } });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        if (conversation.userId !== userId) {
            throw new common_1.ForbiddenException('Only the conversation creator can change sharing');
        }
        const updated = await this.prisma.chatConversation.update({ where: { id: conversationId, accountId }, data: { isShared } });
        return { id: updated.id, isShared: updated.isShared };
    }
    async renameConversation(userId, conversationId, accountId, title) {
        const conversation = await this.prisma.chatConversation.findFirst({ where: { id: conversationId, accountId } });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        if (conversation.userId !== userId) {
            throw new common_1.ForbiddenException('Only the conversation creator can rename it');
        }
        const updated = await this.prisma.chatConversation.update({
            where: { id: conversationId, accountId },
            data: { title, updatedAt: conversation.updatedAt },
        });
        return { id: updated.id, title: updated.title };
    }
    async deleteConversation(userId, conversationId, accountId) {
        const conversation = await this.prisma.chatConversation.findFirst({ where: { id: conversationId, accountId } });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        if (conversation.userId !== userId) {
            throw new common_1.ForbiddenException('Only the conversation creator can delete it');
        }
        await this.prisma.chatConversation.delete({ where: { id: conversationId, accountId } });
    }
    async setConversationPinned(userId, conversationId, accountId, pinned) {
        const conversation = await this.prisma.chatConversation.findFirst({
            where: { id: conversationId, accountId, OR: [{ isShared: true }, { userId }] },
        });
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        if (pinned) {
            await this.prisma.chatConversationPin.createMany({
                data: [{ userId, conversationId }],
                skipDuplicates: true,
            });
        }
        else {
            await this.prisma.chatConversationPin.deleteMany({ where: { userId, conversationId } });
        }
        return { id: conversationId, isPinned: pinned };
    }
    async pollMessages(userId, conversationId, accountId, since) {
        await this.touchPresence(conversationId, userId);
        return this.getConversationMessages(userId, conversationId, accountId, since);
    }
};
exports.ChatConversationService = ChatConversationService;
exports.ChatConversationService = ChatConversationService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], ChatConversationService);
//# sourceMappingURL=chat-conversation.service.js.map