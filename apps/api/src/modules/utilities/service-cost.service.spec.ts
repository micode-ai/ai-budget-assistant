import { ServiceCostService } from './service-cost.service';

describe('ServiceCostService', () => {
  const make = (rows: unknown[], payments: unknown[]) => {
    const prisma = {
      installmentPayment: { findMany: jest.fn().mockResolvedValue(payments) },
      expense: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    return { prisma, svc: new ServiceCostService(prisma as never, { getRates: jest.fn() } as never) };
  };
  const NOW = new Date('2026-12-29T12:00:00Z');
  const payment = { id: 'p1', dueDate: new Date('2026-12-15'), amount: 691, expenseId: null, plan: { service: 'gas', currencyCode: 'PLN' } };

  it('scopes both reads to the account and the last 12 months, live spend only', async () => {
    const { prisma, svc } = make([], [payment]);
    await expect(svc.getCosts('a1', 'PLN', undefined, NOW)).resolves.toEqual({
      currencyCode: 'PLN', fxApproximate: false, total: 691,
      services: [{ service: 'gas', total: 691, months: [{ month: '2026-12', amount: 691 }] }],
    });
    expect(prisma.installmentPayment.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'a1', status: 'paid' });
    const { where } = prisma.expense.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ accountId: 'a1', isDeleted: false, isPlanned: false, isSplitReceivable: false });
    expect(where.date.gte.toISOString().slice(0, 10)).toBe('2026-01-01');
  });

  it('a property leaves out bills that name none', async () => {
    const { prisma, svc } = make([], []);
    await svc.getCosts('a1', 'PLN', 'Flat', NOW);
    expect(JSON.stringify(prisma.expense.findMany.mock.calls[0][0].where)).not.toContain('billsAndUtilities');
    expect(prisma.installmentPayment.findMany.mock.calls[0][0].where.plan).toMatchObject({ propertyLabel: 'Flat' });
  });
});
