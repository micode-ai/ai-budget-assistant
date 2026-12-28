import { BadRequestException } from '@nestjs/common';
import { BudgetsService } from './budgets.service';

const now = new Date(2026, 11, 15, 12);

const budget = {
  id: 'b-1',
  clientId: 'local-1',
  accountId: 'acc-1',
  amount: '1000.00',
  currencyCode: 'PLN',
  period: 'monthly',
  startDate: new Date('2026-01-01'),
  endDate: null,
  categoryAllocations: [],
  periodOverrides: [],
};

function setup(over: Record<string, any> = {}, tier = 0, alerts: any[] = []) {
  const prisma: any = {
    budget: {
      findFirst: jest.fn().mockResolvedValue({ ...budget, ...over }),
      update: jest.fn().mockResolvedValue({ ...budget }),
    },
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: tier }) },
    budgetPeriodOverride: {
      upsert: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    budgetAlert: {
      findMany: jest.fn().mockResolvedValue(alerts),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const cache = { incr: jest.fn(), set: jest.fn(), get: jest.fn() };
  return { prisma, service: new BudgetsService(prisma, {} as any, cache as any) };
}

const set = (service: BudgetsService, periodStart: string, dto = { amount: 1500 } as any) =>
  service.setPeriodLimit('acc-1', 'b-1', periodStart, dto, null, now);

describe('BudgetsService period limits', () => {
  it.each(['2026-12-01', '2027-01-01'])('accepts the current and the next window (%s)', async (day) => {
    const { service, prisma } = setup();

    await set(service, day, { amount: 1500, note: ' holidays ' });

    expect(prisma.budgetPeriodOverride.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ period: 'monthly', amount: 1500, note: 'holidays' }),
      }),
    );
    expect(prisma.budget.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { syncVersion: { increment: 1 } } }),
    );
  });

  it.each(['2026-11-01', '2027-02-01', '2026-12-05'])('refuses another day (%s)', async (day) => {
    const { service, prisma } = setup();

    await expect(set(service, day)).rejects.toThrow(BadRequestException);
    expect(prisma.budgetPeriodOverride.upsert).not.toHaveBeenCalled();
  });

  it('follows the financial month', async () => {
    const { service } = setup();

    await expect(
      service.setPeriodLimit('acc-1', 'b-1', '2026-12-10', { amount: 1 }, 10, now),
    ).resolves.toBeDefined();
  });

  it('refuses a custom budget', async () => {
    const { service } = setup({ period: 'custom' });

    await expect(set(service, '2026-12-01')).rejects.toThrow(BadRequestException);
  });

  it('keeps readable values off an encrypted account', async () => {
    await expect(set(setup({}, 2).service, '2026-12-01')).rejects.toThrow(BadRequestException);
    await expect(
      set(setup({}, 1).service, '2026-12-01', { amount: 5, note: 'trip' }),
    ).rejects.toThrow(BadRequestException);
    await expect(set(setup({}, 1).service, '2026-12-01')).resolves.toBeDefined();
  });

  it('re-arms only the thresholds the new limit is no longer past', async () => {
    const { service, prisma } = setup({}, 0, [
      { id: 'a50', categoryId: null, thresholdPercentage: 50, currentSpent: '900.00' },
      { id: 'a80', categoryId: null, thresholdPercentage: 80, currentSpent: '900.00' },
    ]);

    await set(service, '2026-12-01');

    // 900 of 1500 is past 50% and short of 80%.
    expect(prisma.budgetAlert.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['a80'] } } });
  });

  it('re-arms the window that holds a removed row after the financial month moved', async () => {
    const { service, prisma } = setup({
      periodOverrides: [
        { periodStart: new Date('2026-12-01T00:00:00Z'), period: 'monthly', amount: '2000.00' },
      ],
    });

    await service.removePeriodLimit('acc-1', 'b-1', '2026-12-01', 10);

    expect(prisma.budgetAlert.findMany).toHaveBeenCalledWith({
      where: { budgetId: 'b-1', periodStart: new Date('2026-11-10T00:00:00.000Z') },
    });
  });
});
