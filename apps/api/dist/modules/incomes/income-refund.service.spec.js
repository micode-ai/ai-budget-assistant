"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const income_refund_service_1 = require("./income-refund.service");
const income = (o = {}) => ({ id: 'i1', amount: 12, currencyCode: 'PLN', date: new Date('2026-11-10'), isDebt: false, isDebtRepayment: false, isSplitReceivable: false, encryptedPayload: null, refundOfExpenseId: null, ...o });
const expense = (o = {}) => ({ id: 'e1', amount: 40, currencyCode: 'PLN', isPlanned: false, isSplitReceivable: false, encryptedPayload: null, ...o });
function make(inc, exp, refunded = 0) {
    const prisma = {
        income: {
            findFirst: jest.fn().mockResolvedValue(inc),
            groupBy: jest.fn().mockResolvedValue(refunded ? [{ refundOfExpenseId: 'e1', _sum: { amount: refunded } }] : []),
            update: jest.fn().mockImplementation(async (a) => ({ ...inc, ...a.data })),
        },
        expense: { findFirst: jest.fn().mockResolvedValue(exp), findMany: jest.fn().mockResolvedValue([]) },
    };
    return { svc: new income_refund_service_1.IncomeRefundService(prisma), prisma };
}
describe('IncomeRefundService', () => {
    it('links a partial refund', async () => {
        const { svc, prisma } = make(income(), expense(), 20);
        await svc.link('a', 'i1', 'e1');
        expect(prisma.income.update).toHaveBeenCalledWith({ where: { id: 'i1' }, data: { refundOfExpenseId: 'e1' } });
    });
    it('rejects exceeding the original amount', async () => {
        const { svc } = make(income(), expense(), 35);
        await expect(svc.link('a', 'i1', 'e1')).rejects.toThrow(common_1.BadRequestException);
    });
    it('rejects currency mismatch, encrypted and debt rows', async () => {
        await expect(make(income(), expense({ currencyCode: 'EUR' })).svc.link('a', 'i1', 'e1')).rejects.toThrow(common_1.BadRequestException);
        await expect(make(income({ encryptedPayload: 'x' }), expense()).svc.link('a', 'i1', 'e1')).rejects.toThrow(common_1.BadRequestException);
        await expect(make(income({ isDebt: true }), expense()).svc.link('a', 'i1', 'e1')).rejects.toThrow(common_1.BadRequestException);
    });
    it('404s on missing income or expense', async () => {
        await expect(make(null, expense()).svc.link('a', 'i1', 'e1')).rejects.toThrow(common_1.NotFoundException);
        await expect(make(income(), null).svc.link('a', 'i1', 'e1')).rejects.toThrow(common_1.NotFoundException);
    });
    it('unlink clears and is idempotent', async () => {
        const a = make(income({ refundOfExpenseId: 'e1' }), null);
        await a.svc.unlink('a', 'i1');
        expect(a.prisma.income.update).toHaveBeenCalledWith({ where: { id: 'i1' }, data: { refundOfExpenseId: null } });
        const b = make(income(), null);
        await b.svc.unlink('a', 'i1');
        expect(b.prisma.income.update).not.toHaveBeenCalled();
    });
    it('ranks merchant match above amount only', () => {
        const m = (0, income_refund_service_1.scoreRefundCandidate)({ amount: 12, description: 'Zara refund' }, { amount: 40, merchant: 'Zara' });
        const n = (0, income_refund_service_1.scoreRefundCandidate)({ amount: 12, description: 'Zara refund' }, { amount: 12, merchant: 'Lidl' });
        expect(m).toBeGreaterThan(n);
    });
});
//# sourceMappingURL=income-refund.service.spec.js.map