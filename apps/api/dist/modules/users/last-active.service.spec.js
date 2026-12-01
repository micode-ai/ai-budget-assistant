"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const last_active_service_1 = require("./last-active.service");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
describe('LastActiveService', () => {
    let service;
    let prisma;
    let cache;
    beforeEach(async () => {
        prisma = { user: { update: jest.fn().mockResolvedValue({}) } };
        cache = { setIfAbsent: jest.fn().mockResolvedValue(true) };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                last_active_service_1.LastActiveService,
                { provide: prisma_service_1.PrismaService, useValue: prisma },
                { provide: cache_service_1.CacheService, useValue: cache },
            ],
        }).compile();
        service = module.get(last_active_service_1.LastActiveService);
    });
    it('stamps lastSyncAt when the throttle window is free', async () => {
        await service.touch('user-1');
        expect(cache.setIfAbsent).toHaveBeenCalledWith((0, last_active_service_1.lastActiveKey)('user-1'), last_active_service_1.LAST_ACTIVE_THROTTLE_SEC);
        expect(prisma.user.update).toHaveBeenCalledWith({
            where: { id: 'user-1' },
            data: { lastSyncAt: expect.any(Date) },
        });
    });
    it('skips the DB write while still inside the throttle window', async () => {
        cache.setIfAbsent.mockResolvedValue(false);
        await service.touch('user-1');
        expect(prisma.user.update).not.toHaveBeenCalled();
    });
    it('throttles per user — one user being inside the window does not block another', async () => {
        cache.setIfAbsent.mockImplementation(async (key) => key === (0, last_active_service_1.lastActiveKey)('user-2'));
        await service.touch('user-1');
        await service.touch('user-2');
        expect(prisma.user.update).toHaveBeenCalledTimes(1);
        expect(prisma.user.update).toHaveBeenCalledWith({
            where: { id: 'user-2' },
            data: { lastSyncAt: expect.any(Date) },
        });
    });
    it('never throws when the DB write fails', async () => {
        prisma.user.update.mockRejectedValue(new Error('db down'));
        await expect(service.touch('user-1')).resolves.toBeUndefined();
    });
    it('skips the write when Redis is unavailable rather than writing on every request', async () => {
        cache.setIfAbsent.mockResolvedValue(false);
        await service.touch('user-1');
        expect(prisma.user.update).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=last-active.service.spec.js.map