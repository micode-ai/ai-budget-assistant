import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LoansService } from './loans.service';

const row = {
  id: 'l1',
  accountId: 'a1',
  name: 'Mortgage',
  principal: 100000,
  currencyCode: 'PLN',
  annualRate: 7.5,
  termMonths: 240,
  startDate: new Date('2025-01-10'),
  paymentDay: 5,
  rateType: 'variable',
  matchText: 'PKO',
  balanceOverride: null,
  balanceAsOf: null,
  createdAt: new Date('2025-01-10'),
  updatedAt: new Date('2025-01-10'),
};

describe('LoansService', () => {
  const prisma = {
    loan: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    expense: { findMany: jest.fn() },
  };
  const service = new LoansService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.expense.findMany.mockResolvedValue([{ date: new Date('2025-02-05'), amount: 805.59 }]);
  });

  it('matches payments inside the account and the loan currency only', async () => {
    prisma.loan.findMany.mockResolvedValue([row]);
    const [loan] = await service.findAll('a1');
    expect(loan.payments).toEqual([{ date: '2025-02-05', amount: 805.59 }]);
    expect(prisma.expense.findMany.mock.calls[0][0].where).toMatchObject({
      accountId: 'a1',
      currencyCode: 'PLN',
      isPlanned: false,
      isDeleted: false,
    });
  });

  it('does not query expenses without a match text', async () => {
    prisma.loan.findMany.mockResolvedValue([{ ...row, matchText: null }]);
    const [loan] = await service.findAll('a1');
    expect(loan.payments).toEqual([]);
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });

  it("refuses to touch another account's loan", async () => {
    prisma.loan.findFirst.mockResolvedValue(null);
    await expect(service.update('a2', 'l1', { name: 'x' })).rejects.toThrow(NotFoundException);
    await expect(service.remove('a2', 'l1')).rejects.toThrow(NotFoundException);
    expect(prisma.loan.update).not.toHaveBeenCalled();
    expect(prisma.loan.delete).not.toHaveBeenCalled();
  });

  it('keeps the true-up balance and its date together', async () => {
    prisma.loan.findFirst.mockResolvedValue(row);
    await expect(service.update('a1', 'l1', { balanceOverride: 5000 })).rejects.toThrow(BadRequestException);
    expect(prisma.loan.update).not.toHaveBeenCalled();
  });
});
