import { NotFoundException } from '@nestjs/common';
import { ServiceCostService } from './service-cost.service';

describe('ServiceCostService', () => {
  const NOW = new Date('2026-12-29T12:00:00Z');
  const row = (id: string, over: object = {}) => ({
    id, date: new Date('2026-12-10'), amount: 50, currencyCode: 'PLN', merchant: null, description: null, source: 'manual',
    utilityReading: null, category: { systemKey: 'billsAndUtilities', parent: null }, ...over,
  });
  const make = (rows: unknown[], payments: unknown[] = [], rules: unknown[] = [], found: unknown = null) => {
    const prisma = {
      installmentPayment: { findMany: jest.fn().mockResolvedValue(payments) },
      expense: { findMany: jest.fn().mockResolvedValue(rows), findFirst: jest.fn().mockResolvedValue(found) },
      billServiceRule: { findMany: jest.fn().mockResolvedValue(rules), deleteMany: jest.fn(), createMany: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    return { prisma, svc: new ServiceCostService(prisma as never, { getRates: jest.fn() } as never) };
  };
  const services = async (rows: unknown[], rules: unknown[] = []) =>
    (await make(rows, [], rules).svc.getCosts('a1', 'PLN', undefined, NOW)).services.map((s) => [s.service, s.total]);
  const payment = { id: 'p1', dueDate: new Date('2026-12-15'), amount: 691, expenseId: null, plan: { service: 'gas', currencyCode: 'PLN', name: 'Gas' } };

  it('scopes every read to the account and the last 12 months, live spend only', async () => {
    const { prisma, svc } = make([], [payment]);
    const r = await svc.getCosts('a1', 'PLN', undefined, NOW);
    expect(r).toMatchObject({ currencyCode: 'PLN', fxApproximate: false, total: 691, ignored: [] });
    expect(prisma.installmentPayment.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'a1', status: 'paid' });
    expect(prisma.billServiceRule.findMany.mock.calls[0][0].where).toEqual({ accountId: 'a1' });
    const { where } = prisma.expense.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ accountId: 'a1', isDeleted: false, isPlanned: false, isDebt: false, isDebtRepayment: false, isSplitReceivable: false });
    expect(where.date.gte.toISOString().slice(0, 10)).toBe('2026-01-01');
  });

  it('a property leaves out bills that name none', async () => {
    const { prisma, svc } = make([]);
    await svc.getCosts('a1', 'PLN', 'Flat', NOW);
    expect(prisma.expense.findMany.mock.calls[0][0].where.OR).toHaveLength(2);
    expect(prisma.installmentPayment.findMany.mock.calls[0][0].where.plan).toMatchObject({ propertyLabel: 'Flat' });
  });

  it('reads the service from the name, also outside the bills category, and skips ordinary spending', async () => {
    const other = { category: { systemKey: 'groceries', parent: null } };
    expect(await services([
      row('a', { description: 'Opłata za lokal' }), row('b', { merchant: 'Orange Polska', amount: 20, ...other }),
      row('c', { merchant: 'Biedronka', ...other }), row('d', { description: 'Google', amount: 10 }),
    ])).toEqual([['rent', 50], ['phone', 20], ['other', 10]]);
  });

  it("the user's choice holds for the supplier's other bills and one bill can differ", async () => {
    const rules = [{ key: 'p:google', service: 'none' }, { key: 'e:b', service: 'internet' }];
    expect(await services([row('a', { merchant: 'Google' }), row('b', { merchant: 'Google' })], rules)).toEqual([['internet', 50]]);
  });

  describe('setService', () => {
    const keys = async (expense: object, service: string | null = 'rent') => {
      const { prisma, svc } = make([], [], [], { id: 'pk', merchant: null, description: null, source: 'manual', isPrivate: false, encryptedPayload: null, ...expense });
      await svc.setService('a1', 'u1', 'local', service);
      expect(prisma.expense.findFirst.mock.calls[0][0].where.accountId).toBe('a1');
      return { removed: prisma.billServiceRule.deleteMany.mock.calls[0][0].where.key.in, created: prisma.billServiceRule.createMany.mock.calls[0]?.[0].data };
    };

    it('writes the resolved expense and its supplier', async () => {
      const { created } = await keys({ merchant: 'WSPÓLNOTA' });
      expect(created).toEqual([{ accountId: 'a1', key: 'e:pk', service: 'rent' }, { accountId: 'a1', key: 'p:wspolnota', service: 'rent' }]);
    });

    it('never remembers a nameless bank notification, a private or an encrypted expense', async () => {
      expect((await keys({ source: 'notification', description: 'Bank notification (auto-captured)' })).removed).toEqual(['e:pk']);
      expect((await keys({ merchant: 'X shop', isPrivate: true })).removed).toEqual(['e:pk']);
      expect((await keys({ merchant: 'X shop', encryptedPayload: 'zz' })).removed).toEqual(['e:pk']);
    });

    it('null forgets the choice', async () => {
      expect((await keys({ merchant: 'Google' }, null)).created).toBeUndefined();
    });

    it('refuses an expense outside the account', async () => {
      await expect(make([]).svc.setService('a1', 'u1', 'x', 'gas')).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
