import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Loan as LoanRow, Prisma } from '@prisma/client';
import type { Loan, LoanPayment, LoanRateChange } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CreateLoanDto, LoanRateChangeDto, UpdateLoanDto } from './dto';

const day = (value: Date) => value.toISOString().slice(0, 10);
const toDate = (value: string) => new Date(value.slice(0, 10));

/** 600 instalments at most, so a tighter cap than this would cut a real loan's history. */
const MAX_PAYMENTS = 700;

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(accountId: string): Promise<Loan[]> {
    const rows = await this.prisma.loan.findMany({ where: { accountId }, orderBy: { createdAt: 'desc' } });
    return Promise.all(rows.map((row) => this.toLoan(row)));
  }

  async create(accountId: string, dto: CreateLoanDto): Promise<Loan> {
    const balance = dto.balanceOverride ?? null;
    const asOf = dto.balanceAsOf ?? null;
    this.assertBalancePair(balance, asOf);
    this.assertChangesAfterStart(dto.rateChanges ?? [], dto.startDate.slice(0, 10));
    const row = await this.prisma.loan.create({
      data: {
        accountId,
        name: dto.name.trim(),
        principal: dto.principal,
        currencyCode: dto.currencyCode,
        annualRate: dto.annualRate,
        termMonths: dto.termMonths,
        startDate: toDate(dto.startDate),
        paymentDay: dto.paymentDay,
        rateType: dto.rateType ?? 'fixed',
        matchText: dto.matchText?.trim() || null,
        rateChanges: this.toRateChanges(dto.rateChanges ?? []),
        balanceOverride: balance,
        balanceAsOf: asOf ? toDate(asOf) : null,
      },
    });
    return this.toLoan(row);
  }

  async update(accountId: string, id: string, dto: UpdateLoanDto): Promise<Loan> {
    const existing = await this.findOwned(accountId, id);
    const balance =
      dto.balanceOverride !== undefined ? dto.balanceOverride : existing.balanceOverride;
    const asOf = dto.balanceAsOf !== undefined ? dto.balanceAsOf : existing.balanceAsOf;
    this.assertBalancePair(balance, asOf);
    this.assertChangesAfterStart(
      dto.rateChanges ?? ((existing.rateChanges ?? []) as unknown as LoanRateChange[]),
      dto.startDate ?? day(existing.startDate),
    );

    const row = await this.prisma.loan.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        principal: dto.principal,
        currencyCode: dto.currencyCode,
        annualRate: dto.annualRate,
        termMonths: dto.termMonths,
        startDate: dto.startDate ? toDate(dto.startDate) : undefined,
        paymentDay: dto.paymentDay,
        rateType: dto.rateType,
        rateChanges: dto.rateChanges && this.toRateChanges(dto.rateChanges),
        matchText: dto.matchText === undefined ? undefined : dto.matchText?.trim() || null,
        balanceOverride: dto.balanceOverride,
        balanceAsOf:
          dto.balanceAsOf === undefined ? undefined : dto.balanceAsOf ? toDate(dto.balanceAsOf) : null,
      },
    });
    return this.toLoan(row);
  }

  async remove(accountId: string, id: string): Promise<void> {
    await this.findOwned(accountId, id);
    await this.prisma.loan.delete({ where: { id } });
  }

  private async findOwned(accountId: string, id: string): Promise<LoanRow> {
    const row = await this.prisma.loan.findFirst({ where: { id, accountId } });
    if (!row) throw new NotFoundException('Loan not found');
    return row;
  }

  private assertBalancePair(balance: unknown, asOf: unknown): void {
    if ((balance == null) !== (asOf == null)) {
      throw new BadRequestException('balanceOverride and balanceAsOf must be set together');
    }
  }

  private assertChangesAfterStart(changes: { date: string }[], startDate: string): void {
    if (changes.some((c) => c.date < startDate)) {
      throw new BadRequestException('A rate change cannot be dated before the payout date');
    }
  }

  /** Plain objects for the JSON column, ascending by date, one per date. */
  private toRateChanges(changes: LoanRateChangeDto[]): Prisma.InputJsonObject[] {
    if (new Set(changes.map((c) => c.date)).size !== changes.length) {
      throw new BadRequestException('Only one rate change per date');
    }
    return [...changes]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ date, annualRate, keep }) => ({ date, annualRate, keep }));
  }

  /**
   * Expenses that look like this loan's instalments. Filtering on merchant/description is
   * narrowed by the private-expense middleware, so another member's private row never matches.
   */
  private async findPayments(row: LoanRow): Promise<LoanPayment[]> {
    if (!row.matchText) return [];
    const contains = { contains: row.matchText, mode: 'insensitive' as const };
    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId: row.accountId,
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        currencyCode: row.currencyCode,
        date: { gte: row.startDate },
        OR: [{ merchant: contains }, { description: contains }],
      },
      select: { date: true, amount: true },
      orderBy: { date: 'desc' },
      take: MAX_PAYMENTS,
    });
    return expenses.map((e) => ({ date: day(e.date), amount: Number(e.amount) }));
  }

  private async toLoan(row: LoanRow): Promise<Loan> {
    return {
      id: row.id,
      accountId: row.accountId,
      name: row.name,
      principal: Number(row.principal),
      currencyCode: row.currencyCode,
      annualRate: Number(row.annualRate),
      termMonths: row.termMonths,
      startDate: day(row.startDate),
      paymentDay: row.paymentDay,
      rateType: row.rateType === 'variable' ? 'variable' : 'fixed',
      // Written only by `toRateChanges`, from a validated DTO.
      rateChanges: (row.rateChanges ?? []) as unknown as LoanRateChange[],
      matchText: row.matchText,
      balanceOverride: row.balanceOverride === null ? null : Number(row.balanceOverride),
      balanceAsOf: row.balanceAsOf ? day(row.balanceAsOf) : null,
      payments: await this.findPayments(row),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
