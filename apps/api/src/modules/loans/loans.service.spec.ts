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
  overpayments: [],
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

  describe('overpayments', () => {
    const paid = (id: string, date: string, amount: number) => ({ id, date: new Date(date), amount });

    it('keeps a linked expense, and the twin of an unlinked one, out of instalment matching', async () => {
      prisma.expense.findMany.mockResolvedValue([
        paid('e1', '2025-02-05', 805.59),
        paid('e2', '2025-02-20', 5000),
        paid('e3', '2025-03-05', 805.59),
        paid('e4', '2025-03-07', 2000),
      ]);
      prisma.loan.findMany.mockResolvedValue([
        {
          ...row,
          overpayments: [
            { date: '2025-02-20', amount: 5000, keep: 'term', expenseId: 'e2' },
            { date: '2025-03-06', amount: 2000, keep: 'term', expenseId: null },
          ],
        },
      ]);
      const [loan] = await service.findAll('a1');
      expect(loan.payments.map((p) => p.date)).toEqual(['2025-02-05', '2025-03-05']);
    });

    it('rejects one dated before the payout', async () => {
      prisma.loan.findFirst.mockResolvedValue(row);
      await expect(
        service.update('a1', 'l1', { overpayments: [{ date: '2024-12-01', amount: 100, keep: 'term' }] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('keeps the stored list when a patch omits it', async () => {
      prisma.loan.findFirst.mockResolvedValue(row);
      prisma.loan.update.mockResolvedValue(row);
      await service.update('a1', 'l1', { name: 'Home' });
      expect(prisma.loan.update.mock.calls[0][0].data.overpayments).toBeUndefined();
    });

    it('offers candidates from the account only, hiding others\' private rows', async () => {
      prisma.loan.findFirst.mockResolvedValue(row);
      prisma.expense.findMany.mockResolvedValue([
        { id: 'e9', date: new Date('2025-02-20'), amount: 5000, merchant: null, description: 'Extra' },
      ]);
      await expect(
        service.overpaymentCandidates('a1', 'u1', 'l1', { date: '2025-02-20', amount: 5000 }),
      ).resolves.toEqual([{ id: 'e9', date: '2025-02-20', amount: 5000, title: 'Extra' }]);
      expect(prisma.loan.findFirst).toHaveBeenCalledWith({ where: { id: 'l1', accountId: 'a1' } });
      expect(prisma.expense.findMany.mock.calls[0][0].where).toMatchObject({
        accountId: 'a1',
        currencyCode: 'PLN',
        amount: 5000,
        OR: [{ isPrivate: false }, { userId: 'u1' }],
      });
    });
  });
});
