import { PaymentBillService } from './payment-bill.service';

function setup(expense: unknown, bill: unknown = { reading: { kind: 'electricity', consumption: 85, unit: 'kwh', fixedCost: 39.66 }, mimeType: 'application/pdf', data: Buffer.from('x') }) {
  const prisma = {
    installmentPaymentBill: { findFirst: jest.fn().mockResolvedValue(bill), upsert: jest.fn().mockResolvedValue({}) },
    expense: { findFirst: jest.fn().mockResolvedValue(expense) },
  };
  const utilities = { upsert: jest.fn().mockResolvedValue({}) };
  const documents = { add: jest.fn().mockResolvedValue({}) };
  return { prisma, utilities, documents, svc: new PaymentBillService(prisma as never, utilities as never, documents as never) };
}

describe('PaymentBillService', () => {
  it('puts the consumption and the file on the booked expense', async () => {
    const { svc, prisma, utilities, documents } = setup({ amount: 133.1, utilityReading: null, _count: { documents: 0 } });
    await svc.moveToExpense('a1', 'p1', 'e1');
    expect(prisma.installmentPaymentBill.findFirst).toHaveBeenCalledWith({ where: { paymentId: 'p1', accountId: 'a1' } });
    expect(utilities.upsert).toHaveBeenCalledWith('a1', 'e1', expect.objectContaining({ consumption: 85, fixedCost: 39.66 }));
    expect(documents.add).toHaveBeenCalledWith('a1', 'e1', { name: 'bill.pdf', mimeType: 'application/pdf', dataBase64: 'eA==' });
  });

  it('drops a fixed part the edited amount no longer covers and leaves what the expense already has', async () => {
    const small = setup({ amount: 20, utilityReading: null, _count: { documents: 0 } });
    await small.svc.moveToExpense('a1', 'p1', 'e1');
    expect(small.utilities.upsert.mock.calls[0][2].fixedCost).toBeNull();
    const full = setup({ amount: 133.1, utilityReading: { id: 'r' }, _count: { documents: 1 } });
    await full.svc.moveToExpense('a1', 'p1', 'e1');
    expect(full.utilities.upsert).not.toHaveBeenCalled();
    expect(full.documents.add).not.toHaveBeenCalled();
  });

  it('never fails a payment, and does nothing without a bill', async () => {
    const broken = setup({ amount: 133.1, utilityReading: null, _count: { documents: 0 } });
    broken.utilities.upsert.mockRejectedValue(new Error('x'));
    await expect(broken.svc.moveToExpense('a1', 'p1', 'e1')).resolves.toBeUndefined();
    const none = setup({}, null);
    await none.svc.moveToExpense('a1', 'p1', 'e1');
    expect(none.prisma.expense.findFirst).not.toHaveBeenCalled();
  });
});
