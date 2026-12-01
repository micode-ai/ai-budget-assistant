"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const chat_conversation_service_1 = require("./chat-conversation.service");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
function buildDeps() {
    const prisma = {
        chatConversation: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), findMany: jest.fn(), delete: jest.fn() },
        chatConversationPin: { createMany: jest.fn(), deleteMany: jest.fn() },
        chatMessage: { create: jest.fn().mockResolvedValue({ id: 'm1', createdAt: new Date('2026-05-25T10:00:00Z') }), findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
        accountMember: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn(), del: jest.fn() };
    return { prisma, cache };
}
describe('ChatConversationService', () => {
    let service;
    let deps;
    beforeEach(async () => {
        deps = buildDeps();
        const moduleRef = await testing_1.Test.createTestingModule({
            providers: [
                chat_conversation_service_1.ChatConversationService,
                { provide: prisma_service_1.PrismaService, useValue: deps.prisma },
                { provide: cache_service_1.CacheService, useValue: deps.cache },
            ],
        }).compile();
        service = moduleRef.get(chat_conversation_service_1.ChatConversationService);
    });
    it('touchPresence writes a TTL key', async () => {
        await service.touchPresence('conv-1', 'user-1');
        expect(deps.cache.set).toHaveBeenCalledWith('chat:presence:conv-1:user-1', expect.any(String), 45);
    });
    it('isPresent returns true only when key exists', async () => {
        deps.cache.get.mockResolvedValueOnce('2026-05-25T10:00:00Z');
        expect(await service.isPresent('conv-1', 'user-1')).toBe(true);
        deps.cache.get.mockResolvedValueOnce(null);
        expect(await service.isPresent('conv-1', 'user-2')).toBe(false);
    });
    describe('scoping', () => {
        it('lists shared + own-private conversations for the account', async () => {
            deps.prisma.chatConversation.findMany.mockImplementation((args) => {
                if (args?.where?.pins)
                    return Promise.resolve([]);
                return Promise.resolve([
                    { id: 'c1', title: 'A', isShared: true, userId: 'owner-1', createdAt: new Date(), updatedAt: new Date() },
                ]);
            });
            const res = await service.getConversations('bob-1', 'acc-1');
            expect(deps.prisma.chatConversation.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: { accountId: 'acc-1', OR: [{ isShared: true }, { userId: 'bob-1' }] },
                take: 20,
            }));
            expect(res[0]).toMatchObject({ id: 'c1', isShared: true, isOwner: false, isPinned: false });
        });
        it('marks a row pinned by the caller as isPinned, without duplicating it when it is also in the recent 20', async () => {
            const c1 = { id: 'c1', title: 'Pinned one', isShared: false, userId: 'bob-1', createdAt: new Date(), updatedAt: new Date() };
            const c2 = { id: 'c2', title: 'Not pinned', isShared: false, userId: 'bob-1', createdAt: new Date(), updatedAt: new Date() };
            deps.prisma.chatConversation.findMany.mockImplementation((args) => {
                if (args?.where?.pins)
                    return Promise.resolve([c1]);
                return Promise.resolve([c1, c2]);
            });
            const res = await service.getConversations('bob-1', 'acc-1');
            expect(res.filter((r) => r.id === 'c1')).toHaveLength(1);
            expect(res.map((r) => r.id)).toEqual(['c1', 'c2']);
            expect(res[0]).toMatchObject({ id: 'c1', isPinned: true });
            expect(res[1]).toMatchObject({ id: 'c2', isPinned: false });
        });
        it('includes a pinned conversation that is outside the recent-20 query', async () => {
            const oldPin = { id: 'old-pin', title: 'Old pin', isShared: false, userId: 'bob-1', createdAt: new Date(), updatedAt: new Date() };
            const recentRows = Array.from({ length: 20 }, (_, i) => ({
                id: `recent-${i}`,
                title: `Recent ${i}`,
                isShared: false,
                userId: 'bob-1',
                createdAt: new Date(),
                updatedAt: new Date(),
            }));
            deps.prisma.chatConversation.findMany.mockImplementation((args) => {
                if (args?.where?.pins)
                    return Promise.resolve([oldPin]);
                return Promise.resolve(recentRows);
            });
            const res = await service.getConversations('bob-1', 'acc-1');
            expect(res.map((r) => r.id)).toContain('old-pin');
            expect(res[0]).toMatchObject({ id: 'old-pin', isPinned: true });
            expect(res).toHaveLength(21);
        });
        it('queries the unbounded pinned set scoped to the caller and the account', async () => {
            deps.prisma.chatConversation.findMany.mockResolvedValue([]);
            await service.getConversations('bob-1', 'acc-1');
            expect(deps.prisma.chatConversation.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: { accountId: 'acc-1', OR: [{ isShared: true }, { userId: 'bob-1' }], pins: { some: { userId: 'bob-1' } } },
            }));
            const pinnedCall = deps.prisma.chatConversation.findMany.mock.calls.find((c) => c[0]?.where?.pins);
            expect(pinnedCall?.[0]?.take).toBeUndefined();
        });
        it('returns messages with resolved sender names', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', isShared: true, userId: 'owner-1' });
            deps.prisma.accountMember.findMany.mockResolvedValue([{ userId: 'owner-1', user: { name: 'Alice' } }]);
            deps.prisma.chatMessage.findMany.mockResolvedValue([
                { id: 'm1', conversationId: 'c1', role: 'user', content: 'hi', senderUserId: 'owner-1', mentionedUserIds: [], tokensUsed: null, createdAt: new Date() },
            ]);
            const res = await service.getConversationMessages('owner-1', 'c1', 'acc-1');
            expect(res[0]).toMatchObject({ senderUserId: 'owner-1', senderName: 'Alice' });
        });
        it('returns the LAST 50 messages oldest-first when no `since` is given', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', isShared: true, userId: 'owner-1' });
            deps.prisma.accountMember.findMany.mockResolvedValue([]);
            const msg = (id) => ({ id, conversationId: 'c1', role: 'user', content: id, senderUserId: null, mentionedUserIds: [], tokensUsed: null, createdAt: new Date() });
            deps.prisma.chatMessage.findMany.mockResolvedValue([msg('newest'), msg('older')]);
            const res = await service.getConversationMessages('owner-1', 'c1', 'acc-1');
            const args = deps.prisma.chatMessage.findMany.mock.calls.at(-1)[0];
            expect(args.orderBy).toEqual({ createdAt: 'desc' });
            expect(args.take).toBe(50);
            expect(res.map((m) => m.id)).toEqual(['older', 'newest']);
        });
        it('reads forward from `since` in ascending order', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', isShared: true, userId: 'owner-1' });
            deps.prisma.accountMember.findMany.mockResolvedValue([]);
            deps.prisma.chatMessage.findMany.mockResolvedValue([]);
            await service.getConversationMessages('owner-1', 'c1', 'acc-1', '2026-10-01T00:00:00Z');
            expect(deps.prisma.chatMessage.findMany.mock.calls.at(-1)[0].orderBy).toEqual({ createdAt: 'asc' });
        });
    });
    describe('setConversationShared', () => {
        it('flips isShared for the creator', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1' });
            deps.prisma.chatConversation.update.mockResolvedValue({ id: 'c1', isShared: true });
            const r = await service.setConversationShared('owner-1', 'c1', 'acc-1', 'owner', true);
            expect(deps.prisma.chatConversation.update).toHaveBeenCalledWith({ where: { id: 'c1', accountId: 'acc-1' }, data: { isShared: true } });
            expect(r.isShared).toBe(true);
        });
        it('flips isShared for a non-owner member who created the conversation', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'bob-1' });
            deps.prisma.chatConversation.update.mockResolvedValue({ id: 'c1', isShared: true });
            const r = await service.setConversationShared('bob-1', 'c1', 'acc-1', 'editor', true);
            expect(r.isShared).toBe(true);
        });
        it('rejects a member who is not the conversation creator', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1' });
            await expect(service.setConversationShared('bob-1', 'c1', 'acc-1', 'editor', true)).rejects.toThrow(common_1.ForbiddenException);
        });
        it('throws NotFound when the conversation is not in the account', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue(null);
            await expect(service.setConversationShared('owner-1', 'c-x', 'acc-1', 'owner', true)).rejects.toThrow(common_1.NotFoundException);
        });
    });
    describe('renameConversation', () => {
        it('renames for the creator and writes the CURRENT updatedAt back explicitly, so the row does not teleport to the top of the list', async () => {
            const existingUpdatedAt = new Date('2026-08-01T00:00:00Z');
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1', updatedAt: existingUpdatedAt });
            deps.prisma.chatConversation.update.mockResolvedValue({ id: 'c1', title: 'Grocery budget' });
            const r = await service.renameConversation('owner-1', 'c1', 'acc-1', 'Grocery budget');
            expect(deps.prisma.chatConversation.update).toHaveBeenCalledWith({
                where: { id: 'c1', accountId: 'acc-1' },
                data: { title: 'Grocery budget', updatedAt: existingUpdatedAt },
            });
            expect(r).toEqual({ id: 'c1', title: 'Grocery budget' });
        });
        it('rejects a member who is not the conversation creator (403)', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1', updatedAt: new Date() });
            await expect(service.renameConversation('bob-1', 'c1', 'acc-1', 'New title')).rejects.toThrow(common_1.ForbiddenException);
            expect(deps.prisma.chatConversation.update).not.toHaveBeenCalled();
        });
        it('404s before any ownership check runs, and scopes the lookup by accountId so a row in a DIFFERENT account can never be found and fall through to the 403 branch', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue(null);
            await expect(service.renameConversation('bob-1', 'c1', 'acc-1', 'New title')).rejects.toThrow(common_1.NotFoundException);
            expect(deps.prisma.chatConversation.findFirst).toHaveBeenCalledWith({ where: { id: 'c1', accountId: 'acc-1' } });
            expect(deps.prisma.chatConversation.update).not.toHaveBeenCalled();
        });
    });
    describe('deleteConversation', () => {
        it('hard-deletes the creator\'s conversation with one call, trusting the schema cascade for messages and pins', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1' });
            deps.prisma.chatConversation.delete.mockResolvedValue({ id: 'c1' });
            await service.deleteConversation('owner-1', 'c1', 'acc-1');
            expect(deps.prisma.chatConversation.delete).toHaveBeenCalledWith({ where: { id: 'c1', accountId: 'acc-1' } });
            expect(deps.prisma.chatMessage.deleteMany).not.toHaveBeenCalled();
            expect(deps.prisma.chatConversationPin.deleteMany).not.toHaveBeenCalled();
        });
        it('rejects a member who is not the conversation creator (403)', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1' });
            await expect(service.deleteConversation('bob-1', 'c1', 'acc-1')).rejects.toThrow(common_1.ForbiddenException);
            expect(deps.prisma.chatConversation.delete).not.toHaveBeenCalled();
        });
        it('404s before any ownership check runs, and scopes the lookup by accountId so a row in a DIFFERENT account can never be found and fall through to the 403 branch', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue(null);
            await expect(service.deleteConversation('bob-1', 'c1', 'acc-1')).rejects.toThrow(common_1.NotFoundException);
            expect(deps.prisma.chatConversation.findFirst).toHaveBeenCalledWith({ where: { id: 'c1', accountId: 'acc-1' } });
            expect(deps.prisma.chatConversation.delete).not.toHaveBeenCalled();
        });
    });
    describe('setConversationPinned', () => {
        it('resolves with READ-VISIBILITY, not the /shared creator predicate', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1', isShared: true });
            deps.prisma.chatConversationPin.createMany.mockResolvedValue({ count: 1 });
            await service.setConversationPinned('bob-1', 'c1', 'acc-1', true);
            expect(deps.prisma.chatConversation.findFirst).toHaveBeenCalledWith({
                where: { id: 'c1', accountId: 'acc-1', OR: [{ isShared: true }, { userId: 'bob-1' }] },
            });
        });
        it('lets a NON-creator pin a shared conversation they can see', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1', isShared: true });
            deps.prisma.chatConversationPin.createMany.mockResolvedValue({ count: 1 });
            const r = await service.setConversationPinned('bob-1', 'c1', 'acc-1', true);
            expect(deps.prisma.chatConversationPin.createMany).toHaveBeenCalledWith({
                data: [{ userId: 'bob-1', conversationId: 'c1' }],
                skipDuplicates: true,
            });
            expect(r).toEqual({ id: 'c1', isPinned: true });
        });
        it('lets the creator unpin their own conversation, idempotently via deleteMany', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', userId: 'owner-1', isShared: false });
            deps.prisma.chatConversationPin.deleteMany.mockResolvedValue({ count: 1 });
            const r = await service.setConversationPinned('owner-1', 'c1', 'acc-1', false);
            expect(deps.prisma.chatConversationPin.deleteMany).toHaveBeenCalledWith({ where: { userId: 'owner-1', conversationId: 'c1' } });
            expect(deps.prisma.chatConversationPin.createMany).not.toHaveBeenCalled();
            expect(r).toEqual({ id: 'c1', isPinned: false });
        });
        it('404s a private conversation the caller cannot see (not the creator, not shared) without confirming its existence via 403', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue(null);
            await expect(service.setConversationPinned('bob-1', 'c1', 'acc-1', true)).rejects.toThrow(common_1.NotFoundException);
            expect(deps.prisma.chatConversationPin.createMany).not.toHaveBeenCalled();
        });
    });
    describe('pollMessages', () => {
        it('touches presence and returns messages since timestamp', async () => {
            deps.prisma.chatConversation.findFirst.mockResolvedValue({ id: 'c1', accountId: 'acc-1', isShared: true, userId: 'owner-1' });
            deps.prisma.accountMember.findMany.mockResolvedValue([{ userId: 'owner-1', user: { name: 'Alice' } }]);
            deps.prisma.chatMessage.findMany.mockResolvedValue([]);
            await service.pollMessages('owner-1', 'c1', 'acc-1', '2026-05-25T10:00:00Z');
            expect(deps.cache.set).toHaveBeenCalledWith('chat:presence:c1:owner-1', expect.any(String), 45);
        });
    });
});
//# sourceMappingURL=chat-conversation.service.spec.js.map