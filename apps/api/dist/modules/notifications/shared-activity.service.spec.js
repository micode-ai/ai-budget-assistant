"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shared_activity_service_1 = require("./shared-activity.service");
describe('SharedActivityService dedup', () => {
    const build = () => {
        const seen = new Set();
        const cache = {
            setIfAbsentStrict: jest.fn(async (k) => (seen.has(k) ? false : (seen.add(k), true))),
            del: jest.fn(async (k) => void seen.delete(k)),
        };
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ name: 'A', type: 'shared' }) },
            accountMember: { findMany: jest.fn().mockResolvedValue([{ userId: 'u2' }]) },
            user: { findUnique: jest.fn().mockResolvedValue({ name: 'Bob' }) },
        };
        const notifications = { sendToUsers: jest.fn().mockResolvedValue(undefined) };
        const svc = new shared_activity_service_1.SharedActivityService(prisma, notifications, cache);
        return { svc, cache, notifications };
    };
    it('suppresses a duplicate within the window', async () => {
        const { svc, notifications } = build();
        await svc.notifyExpenseCreated('a', 'u1', 'e1', 5, 'USD');
        await svc.notifyExpenseCreated('a', 'u1', 'e1', 5, 'USD');
        expect(notifications.sendToUsers).toHaveBeenCalledTimes(1);
    });
    it('releases the stamp on failure so a retry notifies', async () => {
        const { svc, notifications } = build();
        notifications.sendToUsers.mockRejectedValueOnce(new Error('boom'));
        await svc.notifyExpenseCreated('a', 'u1', 'e1', 5, 'USD');
        await svc.notifyExpenseCreated('a', 'u1', 'e1', 5, 'USD');
        expect(notifications.sendToUsers).toHaveBeenCalledTimes(2);
    });
    it('fails open when Redis is down', async () => {
        const { svc, cache, notifications } = build();
        cache.setIfAbsentStrict.mockRejectedValue(new Error('down'));
        await svc.notifyExpenseCreated('a', 'u1', 'e1', 5, 'USD');
        expect(notifications.sendToUsers).toHaveBeenCalledTimes(1);
    });
});
//# sourceMappingURL=shared-activity.service.spec.js.map