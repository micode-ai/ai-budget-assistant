import { BadRequestException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { UpdateLoanDto } from './dto';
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
  rateChanges: [],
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

  it('stores rate changes sorted, one per date, and leaves them alone when not sent', async () => {
    prisma.loan.findFirst.mockResolvedValue(row);
    prisma.loan.update.mockResolvedValue(row);
    const later = { date: '2026-06-01', annualRate: 6, keep: 'term' as const };
    const earlier = { date: '2026-01-01', annualRate: 7, keep: 'instalment' as const };

    await service.update('a1', 'l1', { rateChanges: [later, earlier] });
    expect(prisma.loan.update.mock.calls[0][0].data.rateChanges).toEqual([earlier, later]);

    await service.update('a1', 'l1', { name: 'x' });
    expect(prisma.loan.update.mock.calls[1][0].data.rateChanges).toBeUndefined();

    await expect(service.update('a1', 'l1', { rateChanges: [later, later] })).rejects.toThrow(BadRequestException);
    expect(prisma.loan.update).toHaveBeenCalledTimes(2);
  });

  it('refuses a payout date after a recorded rate change', async () => {
    prisma.loan.findFirst.mockResolvedValue({ ...row, rateChanges: [{ date: '2026-01-01', annualRate: 8, keep: 'term' }] });
    await expect(service.update('a1', 'l1', { startDate: '2026-06-10' })).rejects.toThrow(BadRequestException);
    expect(prisma.loan.update).not.toHaveBeenCalled();
  });

  it.each([
    [null],
    [[null]],
    [[[]]],
    [[{ date: '2026-01-01', annualRate: 101, keep: 'term' }]],
    [[{ date: '2026-01-01', annualRate: 5 }]],
    [[{ date: '2026-01-01', annualRate: 5, keep: 'term', extra: 1 }]],
  ])('rejects malformed rate changes %j', async (rateChanges) => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    await expect(pipe.transform({ rateChanges }, { type: 'body', metatype: UpdateLoanDto })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('keeps the true-up balance and its date together', async () => {
    prisma.loan.findFirst.mockResolvedValue(row);
    await expect(service.update('a1', 'l1', { balanceOverride: 5000 })).rejects.toThrow(BadRequestException);
    expect(prisma.loan.update).not.toHaveBeenCalled();
  });
});
