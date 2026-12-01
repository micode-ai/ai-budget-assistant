"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const investment_transaction_handler_1 = require("./investment-transaction.handler");
const mockPrisma = {
    portfolioHolding: { findFirst: jest.fn() },
    investmentTransaction: { upsert: jest.fn(), updateMany: jest.fn() },
};
function makeCtx() {
    return {
        prisma: mockPrisma,
        expensesService: {},
        incomesService: {},
        logger: new common_1.Logger('test'),
    };
}
describe('processInvestmentTransactionChange', () => {
    beforeEach(() => jest.clearAllMocks());
    it('errors when the referenced holding is not found', async () => {
        mockPrisma.portfolioHolding.findFirst.mockResolvedValue(null);
        const result = await (0, investment_transaction_handler_1.processInvestmentTransactionChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'investment_transaction',
            entityId: 'client-tx-1',
            operation: 'create',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: { holdingId: 'missing-holding', type: 'buy', quantity: 1, pricePerUnit: 10, date: '2026-07-01' },
        });
        expect(result).toEqual({ entityId: 'client-tx-1', status: 'error', error: 'Holding not found' });
        expect(mockPrisma.investmentTransaction.upsert).not.toHaveBeenCalled();
    });
    it('adds the fee to totalAmount on a buy', async () => {
        mockPrisma.portfolioHolding.findFirst.mockResolvedValue({ id: 'holding-1' });
        mockPrisma.investmentTransaction.upsert.mockResolvedValue({ id: 'tx-1', syncVersion: 0 });
        await (0, investment_transaction_handler_1.processInvestmentTransactionChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'investment_transaction',
            entityId: 'client-tx-1',
            operation: 'create',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: { holdingId: 'holding-1', type: 'buy', quantity: 2, pricePerUnit: 10, fee: 1, date: '2026-07-01' },
        });
        expect(mockPrisma.investmentTransaction.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ totalAmount: 21 }) }));
    });
    it('subtracts the fee from totalAmount on a sell', async () => {
        mockPrisma.portfolioHolding.findFirst.mockResolvedValue({ id: 'holding-1' });
        mockPrisma.investmentTransaction.upsert.mockResolvedValue({ id: 'tx-1', syncVersion: 0 });
        await (0, investment_transaction_handler_1.processInvestmentTransactionChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'investment_transaction',
            entityId: 'client-tx-2',
            operation: 'create',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: { holdingId: 'holding-1', type: 'sell', quantity: 2, pricePerUnit: 10, fee: 1, date: '2026-07-01' },
        });
        expect(mockPrisma.investmentTransaction.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ totalAmount: 19 }) }));
    });
    it('soft-deletes a transaction scoped by clientId + account', async () => {
        mockPrisma.investmentTransaction.updateMany.mockResolvedValue({ count: 1 });
        const result = await (0, investment_transaction_handler_1.processInvestmentTransactionChange)(makeCtx(), 'acc-1', 'user-1', {
            entityType: 'investment_transaction',
            entityId: 'client-tx-1',
            operation: 'delete',
            clientVersion: 0,
            accountId: 'acc-1',
            payload: {},
        });
        expect(result).toEqual({ entityId: 'client-tx-1', status: 'success' });
        expect(mockPrisma.investmentTransaction.updateMany).toHaveBeenCalledWith({
            where: { clientId: 'client-tx-1', accountId: 'acc-1' },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
    });
});
//# sourceMappingURL=investment-transaction.handler.spec.js.map