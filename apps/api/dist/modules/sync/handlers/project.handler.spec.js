"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const project_handler_1 = require("./project.handler");
const mockPrisma = {
    project: { upsert: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
};
function makeCtx() {
    return {
        prisma: mockPrisma,
        expensesService: {},
        incomesService: {},
        logger: new common_1.Logger('test'),
    };
}
describe('processProjectChange', () => {
    beforeEach(() => jest.clearAllMocks());
    it('upserts a project on create keyed by clientId', async () => {
        mockPrisma.project.upsert.mockResolvedValue({ id: 'srv-proj-1', syncVersion: 0 });
        const result = await (0, project_handler_1.processProjectChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'project',
            entityId: 'client-proj-1',
            operation: 'create',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: { name: 'Vacation', localId: 'client-proj-1' },
        });
        expect(result).toEqual({ entityId: 'client-proj-1', status: 'success', serverId: 'srv-proj-1', serverVersion: 0 });
        expect(mockPrisma.project.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { accountId_clientId: { accountId: 'acc-1', clientId: 'client-proj-1' } } }));
    });
    it('errors updating a project that does not belong to this account (IDOR guard)', async () => {
        mockPrisma.project.findFirst.mockResolvedValue(null);
        const result = await (0, project_handler_1.processProjectChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'project',
            entityId: 'other-accounts-project',
            operation: 'update',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: { name: 'Hijack attempt' },
        });
        expect(result).toEqual({ entityId: 'other-accounts-project', status: 'error', error: 'Project not found' });
        expect(mockPrisma.project.update).not.toHaveBeenCalled();
    });
    it('soft-deletes a project scoped to the account', async () => {
        mockPrisma.project.updateMany.mockResolvedValue({ count: 1 });
        const result = await (0, project_handler_1.processProjectChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'project',
            entityId: 'srv-proj-1',
            operation: 'delete',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: { name: 'Vacation' },
        });
        expect(result).toEqual({ entityId: 'srv-proj-1', status: 'success' });
        expect(mockPrisma.project.updateMany).toHaveBeenCalledWith({
            where: { id: 'srv-proj-1', accountId: 'acc-1' },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
    });
});
//# sourceMappingURL=project.handler.spec.js.map