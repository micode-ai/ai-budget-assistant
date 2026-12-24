import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Loan as LoanRow, Prisma } from '@prisma/client';
import type {
  Loan,
  LoanOverpayment,
  LoanOverpaymentCandidate,
  LoanPayment,
  LoanRateChange,
} from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateLoanDto,
  LoanOverpaymentDto,
  LoanRateChangeDto,
  OverpaymentCandidatesQueryDto,
  UpdateLoanDto,
} from './dto';

const day = (value: Date) => value.toISOString().slice(0, 10);
const toDate = (value: string) => new Date(value.slice(0, 10));

/** 600 instalments at most, so a tighter cap than this would cut a real loan's history. */
const MAX_PAYMENTS = 700;

/** How far from an overpayment's date its expense may be: offered for linking / assumed to be it. */
const CANDIDATE_WINDOW_DAYS = 7;
const SAME_PAYMENT_DAYS = 3;
const MAX_CANDIDATES = 5;

const shiftDays = (value: string, days: number) => new Date(toDate(value).getTime() + days * 86_400_000);

/** Written only by `toOverpayments`, from a validated DTO. */
const storedOverpayments = (row: LoanRow) => (row.overpayments ?? []) as unknown as LoanOverpayment[];

/** An overpayment must not tick an instalment: drop its expense, or its twin when none is linked. */
function withoutOverpayments(
  expenses: { id: string; date: Date; amount: Prisma.Decimal | number }[],
  overpayments: LoanOverpayment[],
): LoanPayment[] {
  const linked = new Set(overpayments.map((o) => o.expenseId).filter(Boolean));
  const left = expenses
    .filter((e) => !linked.has(e.id))
    .map((e) => ({ date: day(e.date), amount: Number(e.amount) }));
  for (const o of overpayments) {
    if (o.expenseId) continue;
    const gap = (p: LoanPayment) => Math.abs(toDate(p.date).getTime() - toDate(o.date).getTime()) / 86_400_000;
    let twin = -1;
    left.forEach((p, i) => {
      if (p.amount === o.amount && gap(p) <= SAME_PAYMENT_DAYS && (twin < 0 || gap(p) < gap(left[twin]))) twin = i;
    });
    if (twin >= 0) left.splice(twin, 1);
  }
  return left;
}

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
    this.assertOverpaymentsAfterStart(dto.overpayments ?? [], dto.startDate.slice(0, 10));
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
        overpayments: this.toOverpayments(dto.overpayments ?? []),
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
    this.assertOverpaymentsAfterStart(
      dto.overpayments ?? storedOverpayments(existing),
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
        overpayments: dto.overpayments && this.toOverpayments(dto.overpayments),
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

  /** Expenses that could be the payment behind an overpayment of this size and day. */
  async overpaymentCandidates(
    accountId: string,
    userId: string,
    id: string,
    query: OverpaymentCandidatesQueryDto,
  ): Promise<LoanOverpaymentCandidate[]> {
    const loan = await this.findOwned(accountId, id);
    const linked = storedOverpayments(loan).flatMap((o) => (o.expenseId ? [o.expenseId] : []));
    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId,
        id: { notIn: linked },
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        currencyCode: loan.currencyCode,
        amount: query.amount,
        date: {
          gte: shiftDays(query.date, -CANDIDATE_WINDOW_DAYS),
          lte: shiftDays(query.date, CANDIDATE_WINDOW_DAYS),
        },
        OR: [{ isPrivate: false }, { userId }],
      },
      select: { id: true, date: true, amount: true, merchant: true, description: true },
      orderBy: { date: 'desc' },
      take: MAX_CANDIDATES,
    });
    return expenses.map((e) => ({
      id: e.id,
      date: day(e.date),
      amount: Number(e.amount),
      title: e.merchant || e.description || '',
    }));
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

  private assertOverpaymentsAfterStart(overpayments: { date: string }[], startDate: string): void {
    if (overpayments.some((o) => o.date < startDate)) {
      throw new BadRequestException('An overpayment cannot be dated before the payout date');
    }
  }

  private toOverpayments(overpayments: LoanOverpaymentDto[]): Prisma.InputJsonObject[] {
    return [...overpayments]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ date, amount, keep, expenseId }) => ({ date, amount, keep, expenseId: expenseId ?? null }));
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
      select: { id: true, date: true, amount: true },
      orderBy: { date: 'desc' },
      take: MAX_PAYMENTS,
    });
    return withoutOverpayments(expenses, storedOverpayments(row));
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
      overpayments: storedOverpayments(row),
      matchText: row.matchText,
      balanceOverride: row.balanceOverride === null ? null : Number(row.balanceOverride),
      balanceAsOf: row.balanceAsOf ? day(row.balanceAsOf) : null,
      payments: await this.findPayments(row),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
