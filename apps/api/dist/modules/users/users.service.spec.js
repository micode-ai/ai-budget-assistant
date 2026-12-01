"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const users_service_1 = require("./users.service");
const group_ownership_service_1 = require("../groups/group-ownership.service");
const prisma_service_1 = require("../../database/prisma.service");
describe('UsersService notification preferences', () => {
    let service;
    let prisma;
    beforeEach(async () => {
        prisma = {
            user: {
                findUnique: jest.fn(),
                update: jest.fn(),
            },
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        service = module.get(users_service_1.UsersService);
    });
    describe('notification preferences — trip settle-up', () => {
        it('includes tripSettleUp in getNotificationPreferences', async () => {
            prisma.user.findUnique = jest.fn().mockResolvedValue({
                notifyBudgetAlerts: true,
                notifySharedActivity: true,
                notifyDebtReminders: true,
                notifyRecurringExpenses: true,
                notifySubscriptionRenewals: true,
                notifyAnomalyAlerts: true,
                notifyTrackingGap: true,
                notifyPurchaseRequests: true,
                notifyTripSettleUp: true,
            });
            const prefs = await service.getNotificationPreferences('user-1');
            expect(prefs.tripSettleUp).toBe(true);
        });
        it('updates notifyTripSettleUp via updateNotificationPreferences', async () => {
            prisma.user.update = jest.fn().mockResolvedValue({ notifyTripSettleUp: false });
            prisma.user.findUnique = jest.fn().mockResolvedValue({ notifyTripSettleUp: false });
            await service.updateNotificationPreferences('user-1', { tripSettleUp: false });
            expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ notifyTripSettleUp: false }) }));
        });
    });
    describe('notification preferences — group reminders (ABA-653)', () => {
        it('defaults groupReminders to true when the column is absent', async () => {
            prisma.user.findUnique = jest.fn().mockResolvedValue({ notifyGroupActivity: false });
            const prefs = await service.getNotificationPreferences('user-1');
            expect(prefs.groupReminders).toBe(true);
            expect(prefs.groupActivity).toBe(false);
        });
        it('reads notifyGroupReminders', async () => {
            prisma.user.findUnique = jest.fn().mockResolvedValue({ notifyGroupReminders: false });
            const prefs = await service.getNotificationPreferences('user-1');
            expect(prefs.groupReminders).toBe(false);
        });
        it('writes only notifyGroupReminders for { groupReminders }', async () => {
            prisma.user.update = jest.fn().mockResolvedValue({});
            prisma.user.findUnique = jest.fn().mockResolvedValue({ notifyGroupReminders: false });
            await service.updateNotificationPreferences('user-1', { groupReminders: false });
            expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'user-1' }, data: { notifyGroupReminders: false } });
        });
    });
    describe('notification preferences — leaflet promos (Gazetka match)', () => {
        it('reads notifyLeafletPromos, defaulting to true', async () => {
            prisma.user.findUnique = jest.fn().mockResolvedValue({ notifyLeafletPromos: false });
            expect((await service.getNotificationPreferences('user-1')).leafletPromos).toBe(false);
            prisma.user.findUnique = jest.fn().mockResolvedValue({});
            expect((await service.getNotificationPreferences('user-1')).leafletPromos).toBe(true);
        });
        it('writes only notifyLeafletPromos for { leafletPromos }', async () => {
            prisma.user.update = jest.fn().mockResolvedValue({});
            prisma.user.findUnique = jest.fn().mockResolvedValue({ notifyLeafletPromos: false });
            await service.updateNotificationPreferences('user-1', { leafletPromos: false });
            expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'user-1' }, data: { notifyLeafletPromos: false } });
        });
    });
});
describe('UsersService.search', () => {
    let service;
    let prisma;
    beforeEach(async () => {
        prisma = {
            user: {
                findMany: jest.fn(),
            },
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        service = module.get(users_service_1.UsersService);
    });
    it('returns [] without querying the DB for a query shorter than 2 characters', async () => {
        const result = await service.search('user-1', 'a');
        expect(result).toEqual([]);
        expect(prisma.user.findMany).not.toHaveBeenCalled();
    });
    it('excludes the caller and inactive users, matches name or email, caps at 20', async () => {
        prisma.user.findMany.mockResolvedValue([
            { id: 'user-2', name: 'Anna', email: 'anna@example.com' },
        ]);
        const result = await service.search('user-1', 'ann');
        expect(prisma.user.findMany).toHaveBeenCalledWith({
            where: {
                id: { not: 'user-1' },
                isActive: true,
                OR: [
                    { name: { contains: 'ann', mode: 'insensitive' } },
                    { email: { contains: 'ann', mode: 'insensitive' } },
                ],
            },
            select: { id: true, name: true, email: true },
            take: 20,
        });
        expect(result).toEqual([{ id: 'user-2', name: 'Anna', email: 'anna@example.com' }]);
    });
});
function makeInMemoryPaymentMethodPrisma() {
    let rows = [];
    let nextId = 0;
    const legacyPairs = new Map();
    const userPaymentMethod = {
        deleteMany: jest.fn(async ({ where }) => {
            const before = rows.length;
            rows = rows.filter((r) => r.userId !== where.userId);
            return { count: before - rows.length };
        }),
        createMany: jest.fn(async ({ data }) => {
            for (const d of data) {
                rows.push({ id: `pm-${++nextId}`, ...d });
            }
            return { count: data.length };
        }),
        findMany: jest.fn(async ({ where }) => rows
            .filter((r) => r.userId === where.userId)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((r) => ({ method: r.method, handle: r.handle }))),
    };
    const user = {
        update: jest.fn(async ({ where, data }) => {
            const current = legacyPairs.get(where.id) ?? { paymentMethod: null, paymentHandle: null };
            const next = {
                paymentMethod: 'paymentMethod' in data ? data.paymentMethod ?? null : current.paymentMethod,
                paymentHandle: 'paymentHandle' in data ? data.paymentHandle ?? null : current.paymentHandle,
            };
            legacyPairs.set(where.id, next);
            return { id: where.id, ...next };
        }),
    };
    return {
        userPaymentMethod,
        user,
        $transaction: jest.fn(async (ops) => Promise.all(ops)),
        _rows: () => rows,
        _seedLegacyPair: (userId, pair) => legacyPairs.set(userId, pair),
        _legacyPair: (userId) => legacyPairs.get(userId) ?? { paymentMethod: null, paymentHandle: null },
    };
}
describe('UsersService.replacePaymentMethods / getPaymentMethods', () => {
    it('happy path: stores the list in the order given and getPaymentMethods returns it ordered by sortOrder', async () => {
        const prisma = makeInMemoryPaymentMethodPrisma();
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        const result = await service.replacePaymentMethods('user-1', [
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'blik', handle: '+48 123 456 789' },
        ]);
        expect(result).toEqual([
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'blik', handle: '+48 123 456 789' },
        ]);
        expect(await service.getPaymentMethods('user-1')).toEqual(result);
    });
    it('replacing truly removes the previous entries — a second call with a disjoint list leaves none of the first list behind', async () => {
        const prisma = makeInMemoryPaymentMethodPrisma();
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        await service.replacePaymentMethods('user-1', [
            { method: 'revolut', handle: 'old-revolut' },
            { method: 'paypal', handle: 'old-paypal' },
        ]);
        expect(prisma._rows()).toHaveLength(2);
        const second = await service.replacePaymentMethods('user-1', [{ method: 'blik', handle: 'new-blik' }]);
        expect(second).toEqual([{ method: 'blik', handle: 'new-blik' }]);
        expect(prisma._rows()).toEqual([
            expect.objectContaining({ userId: 'user-1', method: 'blik', handle: 'new-blik' }),
        ]);
        expect(prisma._rows().some((r) => r.handle === 'old-revolut' || r.handle === 'old-paypal')).toBe(false);
        const fetched = await service.getPaymentMethods('user-1');
        expect(fetched).toEqual([{ method: 'blik', handle: 'new-blik' }]);
    });
    it("replacing one user's list never touches another user's rows", async () => {
        const prisma = makeInMemoryPaymentMethodPrisma();
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        await service.replacePaymentMethods('user-1', [{ method: 'revolut', handle: 'user1-rev' }]);
        await service.replacePaymentMethods('user-2', [{ method: 'paypal', handle: 'user2-pp' }]);
        await service.replacePaymentMethods('user-1', []);
        expect(await service.getPaymentMethods('user-1')).toEqual([]);
        expect(await service.getPaymentMethods('user-2')).toEqual([{ method: 'paypal', handle: 'user2-pp' }]);
    });
    it('clears the legacy paymentMethod/paymentHandle pair in the same transaction — closes the stale-fallback trap', async () => {
        const prisma = makeInMemoryPaymentMethodPrisma();
        prisma._seedLegacyPair('user-1', { paymentMethod: 'revolut', paymentHandle: 'legacy-revolut' });
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        await service.replacePaymentMethods('user-1', [{ method: 'blik', handle: 'blik-x' }]);
        expect(prisma.user.update).toHaveBeenCalledWith({
            where: { id: 'user-1' },
            data: { paymentMethod: null, paymentHandle: null },
        });
        expect(prisma._legacyPair('user-1')).toEqual({ paymentMethod: null, paymentHandle: null });
        expect(await service.getPaymentMethods('user-1')).toEqual([{ method: 'blik', handle: 'blik-x' }]);
    });
    it('the legacy-pair clear and the list write are in the SAME $transaction call (atomic, not a second write)', async () => {
        const prisma = makeInMemoryPaymentMethodPrisma();
        prisma._seedLegacyPair('user-1', { paymentMethod: 'revolut', paymentHandle: 'legacy-revolut' });
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        await service.replacePaymentMethods('user-1', []);
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
        expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(3);
    });
    it("clearing to an empty list also clears the legacy pair — a later delete of the last row can't resurrect it", async () => {
        const prisma = makeInMemoryPaymentMethodPrisma();
        prisma._seedLegacyPair('user-1', { paymentMethod: 'revolut', paymentHandle: 'legacy-revolut' });
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        await service.replacePaymentMethods('user-1', [{ method: 'blik', handle: 'blik-x' }]);
        await service.replacePaymentMethods('user-1', []);
        expect(await service.getPaymentMethods('user-1')).toEqual([]);
        expect(prisma._legacyPair('user-1')).toEqual({ paymentMethod: null, paymentHandle: null });
    });
});
describe('UsersService.updateAcquisition', () => {
    let service;
    let prisma;
    beforeEach(async () => {
        prisma = {
            user: {
                updateMany: jest.fn(),
            },
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [users_service_1.UsersService, { provide: prisma_service_1.PrismaService, useValue: prisma }, { provide: group_ownership_service_1.GroupOwnershipService, useValue: { handleOwnerDeparture: jest.fn() } }],
        }).compile();
        service = module.get(users_service_1.UsersService);
    });
    describe('updateAcquisition', () => {
        it('writes only when acquisitionSource is still null, so first touch cannot be overwritten', async () => {
            prisma.user.updateMany.mockResolvedValue({ count: 1 });
            await service.updateAcquisition('user-1', {
                src: 'google-play',
                loc: 'organic',
                referrerRaw: 'utm_source=google-play&utm_medium=organic',
            });
            expect(prisma.user.updateMany).toHaveBeenCalledWith({
                where: { id: 'user-1', acquisitionSource: null },
                data: {
                    acquisitionSource: 'google-play',
                    acquisitionLocation: 'organic',
                    acquisitionLanguage: undefined,
                    acquisitionPlan: undefined,
                    acquisitionReferrerRaw: 'utm_source=google-play&utm_medium=organic',
                },
            });
        });
        it('resolves without throwing when the guard matched nothing', async () => {
            prisma.user.updateMany.mockResolvedValue({ count: 0 });
            await expect(service.updateAcquisition('user-1', { src: 'blog' })).resolves.toBeUndefined();
        });
    });
});
describe('UsersService.deactivate (ABA-650)', () => {
    it('anonymizes the group identity and updates the account inside the ownership transaction', async () => {
        const order = [];
        const tx = {
            supportThread: { deleteMany: jest.fn(async () => ({ count: 0 })) },
            user: {
                update: jest.fn(async () => {
                    order.push('update');
                    return { id: 'u1', isActive: false };
                }),
            },
        };
        const groupOwnership = {
            leavePlatform: jest.fn(async (_id, _opts, then) => {
                order.push('groups');
                return then(tx);
            }),
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                users_service_1.UsersService,
                { provide: prisma_service_1.PrismaService, useValue: {} },
                { provide: group_ownership_service_1.GroupOwnershipService, useValue: groupOwnership },
            ],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        await service.deactivate('u1');
        expect(groupOwnership.leavePlatform).toHaveBeenCalledWith('u1', { anonymize: true }, expect.any(Function));
        expect(tx.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { isActive: false } });
        expect(order).toEqual(['groups', 'update']);
        groupOwnership.leavePlatform.mockRejectedValueOnce(new Error('db down'));
        tx.user.update.mockClear();
        await expect(service.deactivate('u1')).rejects.toThrow('db down');
        expect(tx.user.update).not.toHaveBeenCalled();
    });
    it('deletes the support thread (messages cascade) before the account update, in the same transaction', async () => {
        const order = [];
        const tx = {
            supportThread: {
                deleteMany: jest.fn(async () => {
                    order.push('support');
                    return { count: 1 };
                }),
            },
            user: {
                update: jest.fn(async () => {
                    order.push('update');
                    return { id: 'u1', isActive: false };
                }),
            },
        };
        const groupOwnership = {
            leavePlatform: jest.fn(async (_id, _opts, then) => then(tx)),
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                users_service_1.UsersService,
                { provide: prisma_service_1.PrismaService, useValue: {} },
                { provide: group_ownership_service_1.GroupOwnershipService, useValue: groupOwnership },
            ],
        }).compile();
        const service = module.get(users_service_1.UsersService);
        const result = await service.deactivate('u1');
        expect(tx.supportThread.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
        expect(order).toEqual(['support', 'update']);
        expect(result).toEqual({ id: 'u1', isActive: false });
    });
});
//# sourceMappingURL=users.service.spec.js.map