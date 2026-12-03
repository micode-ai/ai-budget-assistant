import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

/** The lent-debt columns `getDebtSummary` reads — never the receipt blob. */
const DEBT_ROW_SELECT = {
  id: true,
  amount: true,
  currencyCode: true,
  debtContactName: true,
  debtDueDate: true,
  date: true,
  description: true,
} as const;

interface DebtRow {
  id: string;
  amount: unknown;
  currencyCode: string;
  debtContactName: string | null;
  debtDueDate: Date | null;
  date: Date;
  description: string | null;
}

interface RepaymentRow {
  id: string;
  amount: unknown;
  date: Date;
  description: string | null;
}

function groupRepayments<R extends RepaymentRow>(rows: R[], key: (r: R) => string | null): Map<string, R[]> {
  const map = new Map<string, R[]>();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
}

@Injectable()
export class DebtsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDebtSummary(accountId: string) {
    // 1. Find all expenses where isDebt=true (money I lent)
    const lentDebts = await this.prisma.expense.findMany({
      where: { accountId, isDebt: true, isDeleted: false },
      select: DEBT_ROW_SELECT,
      orderBy: { date: 'desc' },
    });

    // 2. One query for ALL repayment incomes of these debts (was one query per debt), grouped in memory.
    //    The date-asc order is applied before grouping, so each debt's list keeps its old order.
    const lentRepayments = lentDebts.length
      ? await this.prisma.income.findMany({
          where: { accountId, isDebtRepayment: true, relatedDebtExpenseId: { in: lentDebts.map((d) => d.id) }, isDeleted: false },
          select: { id: true, amount: true, date: true, description: true, relatedDebtExpenseId: true },
          orderBy: { date: 'asc' },
        })
      : [];
    const lentSummaries = this.summarize('lent', lentDebts, groupRepayments(lentRepayments, (r) => r.relatedDebtExpenseId));

    // 3. Find all incomes where isDebt=true (money I borrowed)
    const borrowedDebts = await this.prisma.income.findMany({
      where: { accountId, isDebt: true, isDeleted: false },
      orderBy: { date: 'desc' },
    });

    // 4. Same single-query shape for the repayment expenses of the borrowed side
    const borrowedRepayments = borrowedDebts.length
      ? await this.prisma.expense.findMany({
          where: { accountId, isDebtRepayment: true, relatedDebtIncomeId: { in: borrowedDebts.map((d) => d.id) }, isDeleted: false },
          select: { id: true, amount: true, date: true, description: true, relatedDebtIncomeId: true },
          orderBy: { date: 'asc' },
        })
      : [];
    const borrowedSummaries = this.summarize('borrowed', borrowedDebts, groupRepayments(borrowedRepayments, (r) => r.relatedDebtIncomeId));

    // 5. Compute totals
    const defaultCurrency = lentSummaries[0]?.currencyCode || borrowedSummaries[0]?.currencyCode || 'USD';
    return {
      lent: lentSummaries,
      borrowed: borrowedSummaries,
      totals: {
        totalLent: lentSummaries.reduce((s, d) => s + d.originalAmount, 0),
        totalBorrowed: borrowedSummaries.reduce((s, d) => s + d.originalAmount, 0),
        totalLentRemaining: lentSummaries.reduce((s, d) => s + d.remainingAmount, 0),
        totalBorrowedRemaining: borrowedSummaries.reduce((s, d) => s + d.remainingAmount, 0),
        currencyCode: defaultCurrency,
      },
    };
  }

  private summarize<T extends 'lent' | 'borrowed'>(
    type: T,
    debts: DebtRow[],
    repaymentsByDebt: Map<string, RepaymentRow[]>,
  ) {
    const now = new Date();
    return debts.map((debt) => {
      const repayments = repaymentsByDebt.get(debt.id) ?? [];
      const totalRepaid = repayments.reduce((sum, r) => sum + Number(r.amount), 0);
      const remaining = Number(debt.amount) - totalRepaid;
      let status: 'active' | 'paid' | 'overdue' = 'active';
      if (remaining <= 0) status = 'paid';
      else if (debt.debtDueDate && debt.debtDueDate < now) status = 'overdue';

      return {
        id: debt.id,
        type,
        contactName: debt.debtContactName || 'Unknown',
        originalAmount: Number(debt.amount),
        currencyCode: debt.currencyCode,
        totalRepaid,
        remainingAmount: Math.max(0, remaining),
        status,
        dueDate: debt.debtDueDate,
        date: debt.date,
        description: debt.description,
        repayments: repayments.map((r) => ({
          id: r.id,
          amount: Number(r.amount),
          date: r.date,
          description: r.description,
        })),
      };
    });
  }

  async recordRepayment(
    accountId: string,
    userId: string,
    debtId: string,
    amount: number,
    date?: string,
  ) {
    const repayDate = date ? new Date(date) : new Date();

    // debtId may be the mobile's local clientId — resolve to the server PK
    // before storing it as the related-debt foreign key below.
    // Try lent debt (expense with isDebt=true)
    const lentDebt = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDebt: true,
        isDeleted: false,
        OR: [{ id: debtId }, { clientId: debtId }],
      },
      select: { id: true, currencyCode: true, debtContactName: true },
    });
    if (lentDebt) {
      const income = await this.prisma.income.create({
        data: {
          userId,
          accountId,
          clientId: `repay-${lentDebt.id}-${Date.now()}`,
          amount,
          currencyCode: lentDebt.currencyCode,
          description: `Repayment from ${lentDebt.debtContactName || 'contact'}`,
          date: repayDate,
          isDebtRepayment: true,
          relatedDebtExpenseId: lentDebt.id,
          debtContactName: lentDebt.debtContactName,
        },
      });
      return { type: 'lent' as const, record: income };
    }

    // Try borrowed debt (income with isDebt=true)
    const borrowedDebt = await this.prisma.income.findFirst({
      where: {
        accountId,
        isDebt: true,
        isDeleted: false,
        OR: [{ id: debtId }, { clientId: debtId }],
      },
    });
    if (borrowedDebt) {
      const expense = await this.prisma.expense.create({
        data: {
          userId,
          accountId,
          clientId: `repay-${borrowedDebt.id}-${Date.now()}`,
          amount,
          currencyCode: borrowedDebt.currencyCode,
          description: `Repayment to ${borrowedDebt.debtContactName || 'contact'}`,
          date: repayDate,
          isDebtRepayment: true,
          relatedDebtIncomeId: borrowedDebt.id,
          debtContactName: borrowedDebt.debtContactName,
        },
      });
      return { type: 'borrowed' as const, record: expense };
    }

    throw new Error(`Debt with id "${debtId}" not found`);
  }

  async createDebt(
    accountId: string,
    userId: string,
    dto: {
      contactName: string;
      amount: number;
      currencyCode: string;
      direction: 'lent' | 'borrowed';
      dueDate?: string;
    },
  ) {
    const date = new Date();
    const debtDueDate = dto.dueDate ? new Date(dto.dueDate) : undefined;
    const sanitizedContact = dto.contactName.slice(0, 100);

    if (dto.direction === 'lent') {
      const expense = await this.prisma.expense.create({
        data: {
          userId,
          accountId,
          clientId: `debt-lent-${Date.now()}`,
          amount: dto.amount,
          currencyCode: dto.currencyCode,
          description: `Lent to ${sanitizedContact}`,
          date,
          isDebt: true,
          debtContactName: sanitizedContact,
          debtDueDate,
        },
      });
      return { type: 'lent' as const, record: expense };
    } else {
      const income = await this.prisma.income.create({
        data: {
          userId,
          accountId,
          clientId: `debt-borrowed-${Date.now()}`,
          amount: dto.amount,
          currencyCode: dto.currencyCode,
          description: `Borrowed from ${sanitizedContact}`,
          date,
          isDebt: true,
          debtContactName: sanitizedContact,
          debtDueDate,
        },
      });
      return { type: 'borrowed' as const, record: income };
    }
  }
}
