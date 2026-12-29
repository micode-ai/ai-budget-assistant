import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UtilitiesService } from './utilities.service';

describe('UtilitiesService', () => {
  const make = (expense: unknown) => {
    const prisma = {
      expense: { findFirst: jest.fn().mockResolvedValue(expense) },
      utilityReading: { upsert: jest.fn().mockResolvedValue({}), findFirst: jest.fn(), findUnique: jest.fn().mockResolvedValue(null), delete: jest.fn(), findMany: jest.fn() },
    };
    return { prisma, svc: new UtilitiesService(prisma as never, {} as never, { incrementWindow: jest.fn(), incr: jest.fn(), get: jest.fn(), set: jest.fn() } as never) };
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
    await expect(svc.upsert('a1', 'x', { kind: 'gas', consumption: 1, unit: 'm3' })).rejects.toBeInstanceOf(NotFoundException);
  });

  const bill = { kind: 'electricity', consumption: 85, unit: 'kwh' } as const;

  it('prices a unit without the fixed charges and stores the period', async () => {
    const { prisma, svc } = make({ id: 'e1', amount: 133.1 });
    await svc.upsert('a1', 'e1', { ...bill, fixedCost: 39.66, periodStart: '2026-11-12', periodEnd: '2026-12-12' });
    expect(prisma.utilityReading.upsert.mock.calls[0][0].update).toMatchObject({
      unitPrice: 1.09929, fixedCost: 39.66, periodStart: new Date('2026-11-12T00:00:00Z'),
    });
  });

  it('keeps the stored bill details when an older app sends none', async () => {
    const { prisma, svc } = make({ id: 'e1', amount: 133.1 });
    prisma.utilityReading.findUnique.mockResolvedValue({ fixedCost: 39.66 });
    await svc.upsert('a1', 'e1', bill);
    const { update } = prisma.utilityReading.upsert.mock.calls[0][0];
    expect(update.unitPrice).toBe(1.09929);
    expect(update.fixedCost).toBeUndefined();
    expect(update.periodStart).toBeUndefined();
  });

  it('refuses a fixed part that is not below the bill, and half a period', async () => {
    const { svc } = make({ id: 'e1', amount: 30 });
    await expect(svc.upsert('a1', 'e1', { ...bill, fixedCost: 30 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.upsert('a1', 'e1', { ...bill, periodStart: '2026-11-12' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it("hides the bill of another member's private expense", async () => {
    const { prisma, svc } = make(null);
    prisma.utilityReading.findFirst.mockResolvedValue({ id: 'r', bill: { provider: 'X' }, expense: { isPrivate: true, userId: 'other' } });
    await expect(svc.findForExpense('a1', 'e1')).resolves.toEqual({ id: 'r', bill: null });
  });

  it('gives the chat no private bills and compares the two latest', async () => {
    const { prisma, svc } = make(null);
    const row = (end: string, amount: number) => ({
      kind: 'gas', unit: 'm3', consumption: 10, propertyLabel: null, periodStart: null, periodEnd: new Date(end), fixedCost: null, bill: null,
      expense: { id: end, amount, currencyCode: 'PLN', date: new Date(end) },
    });
    prisma.utilityReading.findMany.mockResolvedValue([row('2026-10-31', 100), row('2026-11-30', 130)]);
    const { bills, comparisons } = await svc.getBills('a1', 'gas');
    expect(prisma.utilityReading.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'a1', kind: 'gas', expense: { isPrivate: false } });
    expect(bills.map((b) => b.amount)).toEqual([130, 100]);
    expect(comparisons).toEqual([expect.objectContaining({ amountChange: 30, dueToUnitPrice: 30 })]);
  });
});
