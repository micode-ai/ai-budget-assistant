"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const trip_archived_guard_1 = require("./trip-archived.guard");
describe('TripArchivedGuard', () => {
    function mockContext(accountId) {
        return {
            switchToHttp: () => ({
                getRequest: () => ({ accountId, method: 'POST' }),
            }),
        };
    }
    it('allows the request when the account is not archived', async () => {
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ tripStatus: 'active' }) },
        };
        const guard = new trip_archived_guard_1.TripArchivedGuard(prisma);
        await expect(guard.canActivate(mockContext('acc-1'))).resolves.toBe(true);
    });
    it('throws ForbiddenException when the account is archived', async () => {
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ tripStatus: 'archived' }) },
        };
        const guard = new trip_archived_guard_1.TripArchivedGuard(prisma);
        await expect(guard.canActivate(mockContext('acc-1'))).rejects.toThrow(common_1.ForbiddenException);
    });
    it('allows non-trip accounts (tripStatus is null)', async () => {
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ tripStatus: null }) },
        };
        const guard = new trip_archived_guard_1.TripArchivedGuard(prisma);
        await expect(guard.canActivate(mockContext('acc-1'))).resolves.toBe(true);
    });
});
//# sourceMappingURL=trip-archived.guard.spec.js.map