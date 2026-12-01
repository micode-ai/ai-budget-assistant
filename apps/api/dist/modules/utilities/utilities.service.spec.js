"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const utilities_service_1 = require("./utilities.service");
describe('UtilitiesService', () => {
    const make = (expense) => {
        const prisma = {
            expense: { findFirst: jest.fn().mockResolvedValue(expense) },
            utilityReading: { upsert: jest.fn().mockResolvedValue({}), findFirst: jest.fn(), delete: jest.fn(), findMany: jest.fn() },
        };
        return { prisma, svc: new utilities_service_1.UtilitiesService(prisma, {}) };
    };
    it('derives the unit price and writes the resolved expense PK', async () => {
        const { prisma, svc } = make({ id: 'e-pk', amount: 120 });
        await svc.upsert('a1', 'client-id', { kind: 'electricity', consumption: 300, unit: 'kwh', propertyLabel: ' Flat ' });
        const arg = prisma.utilityReading.upsert.mock.calls[0][0];
        expect(arg.where).toEqual({ expenseId: 'e-pk' });
        expect(arg.create).toMatchObject({ accountId: 'a1', expenseId: 'e-pk', unitPrice: 0.4, propertyLabel: 'Flat' });
        expect(arg.update.unitPrice).toBe(0.4);
    });
    it('rejects an expense outside the account', async () => {
        const { svc } = make(null);
        await expect(svc.upsert('a1', 'x', { kind: 'gas', consumption: 1, unit: 'm3' })).rejects.toBeInstanceOf(common_1.NotFoundException);
    });
});
//# sourceMappingURL=utilities.service.spec.js.map