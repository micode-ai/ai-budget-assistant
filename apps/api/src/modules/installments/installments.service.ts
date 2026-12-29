import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateInstallmentPlanDto,
  LinkInstallmentPaymentDto,
  PayInstallmentDto,
  PayOffInstallmentDto,
  PayoffCandidatesQueryDto,
  UpdateInstallmentPlanDto,
} from './dto';
import { ExpensesService } from '../expenses/expenses.service';
import type { InstallmentMatch } from '@budget/shared-types';
import { matchPayments, matchTolerance, MATCH_EARLY_DAYS, MATCH_LATE_DAYS } from '../../common/utils/service-payments';
import { expensePayee, payeesLooselyMatch, DUP_DAY_MS } from '../anomaly/anomaly-helpers.util';
import { CacheService } from '../../common/cache/cache.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { resolveExpenseCategoryId } from '../expenses/expense-category-resolver.util';
import { invalidateExpenseChatCache } from '../expenses/expense-cache.util';
import { safeToSpendCacheKey } from '../insights/safe-to-spend.service';
import { cashFlowForecastCacheKey } from '../insights/cash-flow-forecast.service';
import { ExpenseCreatedHooksService } from '../expenses/expense-created-hooks.service';
import { PaymentBillService } from './payment-bill.service';
import { buildSchedule, formatDateOnly, parseDateOnly, scheduleFromRows } from './installment-schedule.util';

type PlanWithPayments = Prisma.InstallmentPlanGetPayload<{ include: { payments: true } }>;

/** How far from the payoff day an existing expense is still offered for linking. */
const CANDIDATE_WINDOW_DAYS = 7;
const MAX_CANDIDATES = 5;

/** What became of the expense a paid payment booked. */
export type InstallmentExpenseState = 'linked' | 'changed' | 'deleted';

@Injectable()
export class InstallmentsService {
  private readonly logger = new Logger(InstallmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    private readonly createdHooks: ExpenseCreatedHooksService,
    private readonly expensesService: ExpensesService,
    @Optional() private readonly bills?: PaymentBillService,
  ) {}

  toResponse(plan: PlanWithPayments, states?: Map<string, InstallmentExpenseState>) {
    const payments = [...plan.payments].sort((a, b) => a.seq - b.seq);
    const pending = payments.filter((p) => p.status === 'pending');
    const cents = pending.reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0);
    return {
      id: plan.id,
      accountId: plan.accountId,
      name: plan.name,
      totalAmount: Number(plan.totalAmount),
      currencyCode: plan.currencyCode,
      paymentCount: plan.paymentCount,
      intervalUnit: plan.intervalUnit,
      intervalCount: plan.intervalCount,
      firstDueDate: formatDateOnly(plan.firstDueDate),
      categoryId: plan.categoryId,
      status: plan.status,
      service: plan.service ?? null,
      propertyLabel: plan.propertyLabel ?? null,
      remainingAmount: cents / 100,
      nextDueDate: pending.length ? formatDateOnly(pending[0].dueDate) : null,
      payments: payments.map((p) => ({
        id: p.id,
        planId: p.planId,
        seq: p.seq,
        dueDate: formatDateOnly(p.dueDate),
        amount: Number(p.amount),
        status: p.status,
        paidAt: p.paidAt ? p.paidAt.toISOString() : null,
        expenseId: p.expenseId,
        expenseState: p.status === 'paid' && p.expenseId ? (states?.get(p.id) ?? null) : null,
        payoffId: p.payoffId ?? null,
        payoffAmount: p.payoffAmount == null ? null : Number(p.payoffAmount),
        payoffLinked: !!p.payoffLinked,
      })),
    };
  }

  /**
   * For every paid payment: is the booked expense still there, and still as booked? 'changed' means the
   * user edited it, ticked it against the bank or it came from an import, so the client asks before
   * removing it.
   */
  private async expenseStates(accountId: string, plans: PlanWithPayments[]) {
    const states = new Map<string, InstallmentExpenseState>();
    const paid = plans.flatMap((plan) =>
      plan.payments
        .filter((p) => p.status === 'paid' && p.expenseId)
        .map((p) => ({ payment: p, currencyCode: plan.currencyCode })),
    );
    if (paid.length === 0) return states;
    const rows = await this.prisma.expense.findMany({
      where: { accountId, id: { in: paid.map((x) => x.payment.expenseId as string) }, isDeleted: false },
      select: { id: true, amount: true, currencyCode: true, isCleared: true, syncVersion: true, externalRef: true },
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const { payment, currencyCode } of paid) {
      const e = byId.get(payment.expenseId as string);
      // A linked expense was never ours, so it cannot have "changed". A payoff booked one expense for
      // the whole group, so it is compared with the group's money.
      const changed =
        !!e &&
        !payment.payoffLinked &&
        (Number(e.amount) !== Number(payment.payoffAmount ?? payment.amount) ||
          e.currencyCode !== currencyCode ||
          e.isCleared ||
          e.syncVersion > 0 ||
          !!e.externalRef);
      states.set(payment.id, !e ? 'deleted' : changed ? 'changed' : 'linked');
    }
    return states;
  }

  async create(accountId: string, userId: string, dto: CreateInstallmentPlanDto) {
    const intervalCount = dto.intervalCount ?? 1;
    const intervalUnit = dto.intervalUnit ?? 'month';
    // The DTO requires the even-split fields whenever `payments` is absent.
    const schedule = dto.payments
      ? scheduleFromRows(dto.payments)
      : buildSchedule(dto.totalAmount!, dto.paymentCount!, intervalUnit, intervalCount, parseDateOnly(dto.firstDueDate!));
    if (!schedule) throw new BadRequestException('Invalid date');
    if (schedule.some((p) => p.amount <= 0)) {
      throw new BadRequestException('Total is too small for this number of payments');
    }
    // The app addresses a category by its LOCAL id (a device UUID or a seeded `default-exp-*`)
    // until a pull overwrites it, so a bare `id` lookup refused most picks made on a phone.
    // Resolve it the way every expense write does, and store the resolved server PK.
    const categoryId = dto.categoryId
      ? await resolveExpenseCategoryId(this.prisma, dto.categoryId, accountId, 'expense')
      : null;
    if (dto.categoryId && !categoryId) throw new BadRequestException('Unknown category');
    const plan = await this.prisma.installmentPlan.create({
      data: {
        accountId,
        userId,
        name: dto.name.trim(),
        totalAmount: schedule.reduce((sum, p) => sum + Math.round(p.amount * 100), 0) / 100,
        currencyCode: dto.currencyCode.toUpperCase(),
        paymentCount: schedule.length,
        intervalUnit,
        intervalCount,
        firstDueDate: schedule[0].dueDate,
        categoryId,
        service: dto.service ?? null,
        propertyLabel: dto.propertyLabel?.trim() || null,
        ...(schedule.every((p) => p.paid) ? { status: 'completed' } : {}),
        payments: {
          create: schedule.map((p) => ({
            accountId,
            seq: p.seq,
            dueDate: p.dueDate,
            amount: p.amount,
            ...(p.paid ? { status: 'paid', paidAt: p.dueDate } : {}),
          })),
        },
      },
      include: { payments: true },
    });
    this.planChanged(accountId);
    return this.toResponse(plan);
  }

  async findAll(accountId: string, status?: string) {
    const plans = await this.prisma.installmentPlan.findMany({
      where: { accountId, ...(status ? { status } : {}) },
      include: { payments: true },
      orderBy: { createdAt: 'desc' },
    });
    const states = await this.expenseStates(accountId, plans);
    return plans.map((p) => this.toResponse(p, states));
  }

  async findOne(accountId: string, id: string) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id, accountId },
      include: { payments: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    return this.toResponse(plan, await this.expenseStates(accountId, [plan]));
  }

  /** Pending payments due in [from, to], summed per currency. `purchases` leaves service plans out. */
  async committedBetween(accountId: string, from: string, to: string, purchases = false) {
    const rows = await this.prisma.installmentPayment.findMany({
      where: {
        accountId,
        status: 'pending',
        dueDate: { gte: parseDateOnly(from), lte: parseDateOnly(to) },
        plan: { status: 'active', ...(purchases ? { service: null } : {}) },
      },
      select: { amount: true, plan: { select: { currencyCode: true } } },
    });
    const cents = new Map<string, number>();
    for (const r of rows) {
      const c = r.plan.currencyCode;
      cents.set(c, (cents.get(c) ?? 0) + Math.round(Number(r.amount) * 100));
    }
    return [...cents].map(([currencyCode, c]) => ({ currencyCode, amount: c / 100 }));
  }

  async markPaid(
    accountId: string,
    userId: string,
    planId: string,
    paymentId: string,
    dto: PayInstallmentDto,
  ) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id: planId, accountId },
      include: { payments: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    const payment = plan.payments.find((p) => p.id === paymentId);
    if (!payment) throw new NotFoundException('Payment not found');
    if (plan.status !== 'active' || payment.status !== 'pending') {
      throw new BadRequestException('Payment is not pending');
    }
    // The client sends its own calendar day; the UTC day is only a fallback for an older client,
    // since it is the previous or next day for a user far from UTC around midnight.
    const date = dto.date ? parseDateOnly(dto.date) : parseDateOnly(formatDateOnly(new Date()));
    const existing = dto.expenseId ? await this.linkableExpense(accountId, userId, dto.expenseId, plan) : null;
    const expenseId = existing?.id ?? randomUUID();

    await this.prisma.$transaction(async (tx) => {
      // CAS: a double tap flips the row once and books once.
      const flipped = await tx.installmentPayment.updateMany({
        // The amount is part of the guard: an edit landing meanwhile must not book the old figure.
        where: { id: paymentId, status: 'pending', amount: payment.amount },
        data: { status: 'paid', paidAt: new Date(), expenseId, ...(existing ? { payoffLinked: true } : {}) },
      });
      if (flipped.count === 0) throw new BadRequestException('Payment is not pending');
      if (existing) await this.lockLinkedExpense(tx, accountId, existing.id, { id: { not: paymentId } });
      else {
        await tx.expense.create({
          data: {
            id: expenseId,
            clientId: randomUUID(),
            accountId,
            userId,
            amount: payment.amount,
            currencyCode: plan.currencyCode,
            description: `${plan.name} (${payment.seq}/${plan.paymentCount})`,
            merchant: plan.name,
            categoryId: plan.categoryId,
            date,
            source: 'manual',
          },
        });
      }
      const left = await tx.installmentPayment.count({ where: { planId, status: 'pending' } });
      if (left === 0) {
        await tx.installmentPlan.update({ where: { id: planId }, data: { status: 'completed' } });
      }
    });
    await this.bills?.moveToExpense(accountId, paymentId, expenseId);
    if (existing) this.planChanged(accountId);
    else {
      this.afterExpenseBooked(accountId, userId, {
        id: expenseId,
        amount: payment.amount,
        currencyCode: plan.currencyCode,
        source: 'manual',
      });
    }
    return this.findOne(accountId, planId);
  }

  /**
   * A booked expense is a new expense like any other: the same post-create path as
   * ExpensesService.create — chat/user-context caches busted, then the created hooks (anomaly check,
   * family feed, ...). Both fire-and-forget, after the commit.
   */
  private afterExpenseBooked(
    accountId: string,
    userId: string,
    expense: Parameters<ExpenseCreatedHooksService['onExpenseCreated']>[2],
  ) {
    this.planChanged(accountId);
    void this.createdHooks
      .onExpenseCreated(accountId, userId, expense, [])
      .catch(logFireAndForget(this.logger, 'InstallmentsService.onExpenseCreated'));
  }

  /** What is left to pay feeds the chat answers, safe-to-spend and the 30-day forecast: drop their caches. */
  private planChanged(accountId: string) {
    Promise.all([
      invalidateExpenseChatCache(this.cacheService, accountId),
      this.cacheService.delByPrefix(safeToSpendCacheKey(accountId, '')),
      this.cacheService.delByPrefix(cashFlowForecastCacheKey(accountId, '')),
    ]).catch(logFireAndForget(this.logger, 'InstallmentsService.planChanged'));
  }

  /** Two payments naming the same expense: the row lock queues them, so the second sees the first and aborts. */
  private async lockLinkedExpense(
    tx: Prisma.TransactionClient,
    accountId: string,
    expenseId: string,
    others: Prisma.InstallmentPaymentWhereInput,
  ) {
    await tx.$queryRaw`SELECT id FROM expenses WHERE id = ${expenseId} AND account_id = ${accountId} FOR UPDATE`;
    const used = await tx.installmentPayment.findFirst({
      where: { accountId, expenseId, status: 'paid', ...others },
      select: { id: true },
    });
    if (used) throw new BadRequestException('This expense already pays an instalment');
  }

  /**
   * Recorded expenses that look like this plan's payments: those paid before the plan was entered, and those due
   * by now. Suggestions only: `linkExpenses` runs on the user's choice.
   */
  async findMatches(accountId: string, userId: string, planId: string, now = new Date()): Promise<InstallmentMatch[]> {
    const plan = await this.prisma.installmentPlan.findFirst({ where: { id: planId, accountId }, include: { payments: true } });
    if (!plan) throw new NotFoundException('Installment plan not found');
    if (plan.status === 'cancelled') return [];
    const open = plan.payments.filter(
      (p) => !p.expenseId && (p.status === 'paid' || (p.status === 'pending' && p.dueDate.getTime() <= now.getTime() + MATCH_EARLY_DAYS * DUP_DAY_MS)),
    );
    if (open.length === 0) return [];
    const days = open.map((p) => p.dueDate.getTime());
    const taken = await this.prisma.installmentPayment.findMany({
      where: { accountId, status: 'paid', expenseId: { not: null } },
      select: { expenseId: true },
    });
    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId,
        id: { notIn: taken.map((t) => t.expenseId as string) },
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        isDebtRepayment: false,
        isSplitReceivable: false,
        currencyCode: plan.currencyCode,
        date: {
          gte: new Date(Math.min(...days) - MATCH_EARLY_DAYS * DUP_DAY_MS),
          lte: new Date(Math.max(...days) + (MATCH_LATE_DAYS + 1) * DUP_DAY_MS),
        },
        AND: [
          { OR: [{ isPrivate: false }, { userId }] },
          {
            OR: [...new Set(open.map((p) => Number(p.amount)))].map((a) => ({
              amount: { gte: a - matchTolerance(a), lte: a + matchTolerance(a) },
            })),
          },
        ],
      },
      select: {
        id: true, date: true, amount: true, currencyCode: true, merchant: true, description: true, categoryId: true, isRecurring: true,
        category: { select: { systemKey: true } },
      },
      orderBy: { date: 'desc' },
      take: 500,
    });
    const fits = (e: (typeof expenses)[number]) =>
      payeesLooselyMatch(plan.name, expensePayee(e)) ||
      (!!plan.categoryId && e.categoryId === plan.categoryId) ||
      e.category?.systemKey === 'billsAndUtilities';
    return matchPayments(
      open.map((p) => ({ id: p.id, seq: p.seq, dueDate: p.dueDate, amount: Number(p.amount), currencyCode: plan.currencyCode })),
      expenses.map((e) => ({ id: e.id, date: e.date, amount: Number(e.amount), currencyCode: e.currencyCode, row: e })),
      (_, e) => fits(e.row),
    )
      .map(({ payment, expense }) => ({
        paymentId: payment.id,
        seq: payment.seq,
        dueDate: formatDateOnly(payment.dueDate),
        amount: expense.amount,
        expense: {
          id: expense.id,
          date: formatDateOnly(expense.date),
          title: expense.row.merchant || expense.row.description || '',
        },
        repeats: expense.row.isRecurring,
        likely: fits(expense.row),
      }))
      .sort((a, b) => a.seq - b.seq);
  }

  /** Ties recorded expenses to payments: a pending one becomes paid, nothing is booked. All or none. */
  async linkExpenses(accountId: string, userId: string, planId: string, links: LinkInstallmentPaymentDto[]) {
    const plan = await this.prisma.installmentPlan.findFirst({ where: { id: planId, accountId }, include: { payments: true } });
    if (!plan) throw new NotFoundException('Installment plan not found');
    if (plan.status === 'cancelled') throw new BadRequestException('A cancelled plan cannot be edited');
    const resolved: { paymentId: string; expense: { id: string; date: Date } }[] = [];
    for (const link of links) {
      if (!plan.payments.some((p) => p.id === link.paymentId)) throw new NotFoundException('Payment not found');
      resolved.push({ paymentId: link.paymentId, expense: await this.linkableExpense(accountId, userId, link.expenseId, plan) });
    }
    await this.prisma.$transaction(async (tx) => {
      for (const { paymentId, expense } of resolved) {
        const linked = await tx.installmentPayment.updateMany({
          where: { id: paymentId, planId, OR: [{ status: 'pending' }, { status: 'paid', expenseId: null }] },
          data: { status: 'paid', paidAt: expense.date, expenseId: expense.id, payoffLinked: true },
        });
        if (linked.count === 0) throw new BadRequestException('Payment already has an expense');
        await this.lockLinkedExpense(tx, accountId, expense.id, { id: { not: paymentId } });
      }
      const left = await tx.installmentPayment.count({ where: { planId, status: 'pending' } });
      if (left === 0) await tx.installmentPlan.update({ where: { id: planId }, data: { status: 'completed' } });
    });
    for (const { paymentId, expense } of resolved) await this.bills?.moveToExpense(accountId, paymentId, expense.id);
    this.planChanged(accountId);
    return this.findOne(accountId, planId);
  }

  /** Recorded expenses that could be the single transfer behind a payoff of this size and day. */
  async payoffCandidates(accountId: string, userId: string, planId: string, query: PayoffCandidatesQueryDto) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id: planId, accountId },
      select: { currencyCode: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    const taken = await this.prisma.installmentPayment.findMany({
      where: { accountId, status: 'paid', expenseId: { not: null } },
      select: { expenseId: true },
    });
    const day = parseDateOnly(query.date).getTime();
    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId,
        id: { notIn: taken.map((t) => t.expenseId as string) },
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        isDebtRepayment: false,
        isSplitReceivable: false,
        currencyCode: plan.currencyCode,
        amount: query.amount,
        date: {
          gte: new Date(day - CANDIDATE_WINDOW_DAYS * DUP_DAY_MS),
          lte: new Date(day + CANDIDATE_WINDOW_DAYS * DUP_DAY_MS),
        },
        OR: [{ isPrivate: false }, { userId }],
      },
      select: { id: true, date: true, amount: true, merchant: true, description: true },
      orderBy: { date: 'desc' },
      take: MAX_CANDIDATES,
    });
    return expenses.map((e) => ({
      id: e.id,
      date: formatDateOnly(e.date),
      amount: Number(e.amount),
      title: e.merchant || e.description || '',
    }));
  }

  /**
   * Closes a plan with one payment: every pending payment becomes paid and points at ONE expense,
   * either booked here or an existing one. Spend is summed from expense rows, so it counts once.
   */
  async payOff(accountId: string, userId: string, planId: string, dto: PayOffInstallmentDto) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id: planId, accountId },
      include: { payments: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    const pending = plan.payments.filter((p) => p.status === 'pending').sort((a, b) => a.seq - b.seq);
    if (plan.status !== 'active' || pending.length === 0) {
      throw new BadRequestException('Nothing left to pay off');
    }
    const existing = dto.expenseId ? await this.linkableExpense(accountId, userId, dto.expenseId, plan) : null;
    const expenseId = existing?.id ?? randomUUID();
    const amount = existing ? existing.amount : dto.amount;
    const date = dto.date ? parseDateOnly(dto.date) : parseDateOnly(formatDateOnly(new Date()));

    await this.prisma.$transaction(async (tx) => {
      // CAS: a payment paid or a plan paid off meanwhile aborts the whole payoff.
      const flipped = await tx.installmentPayment.updateMany({
        where: { planId, status: 'pending', id: { in: pending.map((p) => p.id) } },
        data: {
          status: 'paid',
          paidAt: new Date(),
          expenseId,
          payoffId: randomUUID(),
          payoffAmount: amount,
          payoffLinked: !!existing,
        },
      });
      if (flipped.count !== pending.length) throw new BadRequestException('Payment is not pending');
      if (existing) {
        await this.lockLinkedExpense(tx, accountId, existing.id, { planId: { not: planId } });
      } else {
        // Reopened payments can leave gaps, so a range is written only when there is none.
        const seqs = pending.map((p) => p.seq);
        const covered =
          seqs.length > 1 && seqs[seqs.length - 1] - seqs[0] === seqs.length - 1
            ? `${seqs[0]}-${seqs[seqs.length - 1]}`
            : seqs.join(', ');
        await tx.expense.create({
          data: {
            id: expenseId,
            clientId: randomUUID(),
            accountId,
            userId,
            amount,
            currencyCode: plan.currencyCode,
            description: `${plan.name} (${covered}/${plan.paymentCount})`,
            merchant: plan.name,
            categoryId: plan.categoryId,
            date,
            source: 'manual',
          },
        });
      }
      await tx.installmentPlan.update({ where: { id: planId }, data: { status: 'completed' } });
    });
    // One expense holds one reading, so only a payoff of a single payment carries its bill.
    if (pending.length === 1) await this.bills?.moveToExpense(accountId, pending[0].id, expenseId);
    if (existing) this.planChanged(accountId);
    else {
      this.afterExpenseBooked(accountId, userId, {
        id: expenseId,
        amount,
        currencyCode: plan.currencyCode,
        source: 'manual',
      });
    }
    return this.findOne(accountId, planId);
  }

  /** The existing expense a payoff may point at; `rawId` is a server id or the device's `clientId`. */
  private async linkableExpense(
    accountId: string,
    userId: string,
    rawId: string,
    plan: PlanWithPayments,
  ) {
    const row = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        isDebtRepayment: false,
        isSplitReceivable: false,
        AND: [{ OR: [{ id: rawId }, { clientId: rawId }] }, { OR: [{ isPrivate: false }, { userId }] }],
      },
      select: { id: true, amount: true, currencyCode: true, date: true },
    });
    if (!row) throw new BadRequestException('Expense not found');
    if (row.currencyCode !== plan.currencyCode) {
      throw new BadRequestException('The expense is in another currency than the plan');
    }
    const used = await this.prisma.installmentPayment.findFirst({
      where: { accountId, expenseId: row.id, status: 'paid' },
      select: { id: true },
    });
    if (used) throw new BadRequestException('This expense already pays an instalment');
    return { id: row.id, amount: Number(row.amount), date: row.date };
  }

  /**
   * Edits the name, the category and the dates and amounts of PENDING payments. Paid ones are locked.
   * The plan total follows the schedule, so a fee or a discount is expressed by the amounts.
   */
  async update(accountId: string, planId: string, dto: UpdateInstallmentPlanDto) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id: planId, accountId },
      include: { payments: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    if (plan.status === 'cancelled') throw new BadRequestException('A cancelled plan cannot be edited');

    const data: Prisma.InstallmentPlanUncheckedUpdateInput = {};
    if (dto.name != null) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('Name is required');
      data.name = name;
    }
    // A purchase plan never turns into a service plan: they count differently in budgets and reminders.
    if (dto.service && plan.service) data.service = dto.service;
    if (dto.categoryId === null) data.categoryId = null;
    else if (dto.categoryId !== undefined) {
      const categoryId = await resolveExpenseCategoryId(this.prisma, dto.categoryId, accountId, 'expense');
      if (!categoryId) throw new BadRequestException('Unknown category');
      data.categoryId = categoryId;
    }

    const edits = new Map<string, { amount: number; dueDate: Date }>();
    for (const e of dto.payments ?? []) {
      const current = plan.payments.find((p) => p.id === e.id);
      if (!current || current.status !== 'pending' || edits.has(e.id)) {
        throw new BadRequestException('Only unpaid payments of this plan can be edited');
      }
      const dueDate = parseDateOnly(e.dueDate);
      if (Number.isNaN(dueDate.getTime())) throw new BadRequestException('Invalid date');
      edits.set(e.id, { amount: e.amount, dueDate });
    }
    // "Pay next" and the next due date follow `seq`, so unpaid dates must not run backwards.
    // Only an edit that moves a date is held to the order, so a plan left out of order by an undo can
    // still be renamed or re-priced.
    const movesDate = plan.payments.some(
      (p) => edits.has(p.id) && edits.get(p.id)!.dueDate.getTime() !== p.dueDate.getTime(),
    );
    if (movesDate) {
      const dates = plan.payments
        .filter((p) => p.status === 'pending')
        .sort((a, b) => a.seq - b.seq)
        .map((p) => (edits.get(p.id)?.dueDate ?? p.dueDate).getTime());
      if (dates.some((d, i) => i > 0 && d < dates[i - 1])) {
        throw new BadRequestException('Payment dates must be in order');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const [id, edit] of edits) {
        const done = await tx.installmentPayment.updateMany({
          where: { id, planId, status: 'pending' },
          data: { amount: edit.amount, dueDate: edit.dueDate },
        });
        if (done.count === 0) throw new BadRequestException('Payment is not pending');
      }
      if (edits.size > 0) {
        const rows = await tx.installmentPayment.findMany({
          where: { planId, status: { not: 'skipped' } },
          select: { seq: true, amount: true, dueDate: true },
        });
        data.totalAmount = rows.reduce((sum, r) => sum + Math.round(Number(r.amount) * 100), 0) / 100;
        const first = rows.find((r) => r.seq === 1);
        if (first) data.firstDueDate = first.dueDate;
      }
      await tx.installmentPlan.update({ where: { id: planId }, data });
    });
    this.planChanged(accountId);
    return this.findOne(accountId, planId);
  }

  /**
   * Returns a paid payment to unpaid. While its expense exists only the LATEST paid payment can be
   * undone, and `removeExpense` says whether the expense goes too; a payment whose expense is already
   * deleted can be reopened whichever it is. A payoff is undone as a whole: every payment it covered
   * reopens, and an expense it only linked is never removed.
   */
  async undoPayment(accountId: string, planId: string, paymentId: string, removeExpense: boolean) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id: planId, accountId },
      include: { payments: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    const payment = plan.payments.find((p) => p.id === paymentId);
    if (!payment) throw new NotFoundException('Payment not found');
    if (plan.status === 'cancelled' || payment.status !== 'paid') {
      throw new BadRequestException('Payment cannot be undone');
    }
    const group = payment.payoffId
      ? plan.payments.filter((p) => p.status === 'paid' && p.payoffId === payment.payoffId)
      : [payment];
    const lastSeq = Math.max(...group.map((p) => p.seq));
    const expense = payment.expenseId
      ? await this.prisma.expense.findFirst({
          where: { id: payment.expenseId, accountId, isDeleted: false },
          select: { id: true },
        })
      : null;
    if (expense) {
      if (plan.payments.some((p) => p.status === 'paid' && p.seq > lastSeq && !group.includes(p))) {
        throw new BadRequestException('Only the latest paid payment can be undone');
      }
      // Removal goes through the ordinary delete (privacy check, caches, alerts, split links) and
      // runs BEFORE the flip: if the flip then fails, the payment reads "expense deleted" and can be
      // reopened, whereas the other order would leave an unpaid payment that books twice.
      if (removeExpense && !payment.payoffLinked) {
        await this.expensesService.remove(accountId, expense.id);
        await this.restoreFoldedNotification(accountId, plan, payment);
      }
    }
    await this.prisma.$transaction(async (tx) => {
      const flipped = await tx.installmentPayment.updateMany({
        where: {
          planId,
          id: { in: group.map((p) => p.id) },
          status: 'paid',
          expenseId: payment.expenseId,
          plan: { status: { not: 'cancelled' } },
        },
        data: {
          status: 'pending',
          paidAt: null,
          expenseId: null,
          ...(payment.payoffId || payment.payoffLinked ? { payoffId: null, payoffAmount: null, payoffLinked: false } : {}),
        },
      });
      if (flipped.count !== group.length) throw new BadRequestException('Payment cannot be undone');
      await tx.installmentPlan.updateMany({
        where: { id: planId, status: 'completed' },
        data: { status: 'active' },
      });
    });
    this.planChanged(accountId);
    return this.findOne(accountId, planId);
  }

  /**
   * Paying folds a matching bank-notification row into the booked expense
   * (`reconcileNotificationStub`). Removing that expense must bring the row back, or a real charge is
   * left recorded nowhere. Only a row deleted within a minute of the payment qualifies.
   */
  private async restoreFoldedNotification(
    accountId: string,
    plan: PlanWithPayments,
    payment: PlanWithPayments['payments'][number],
  ) {
    if (!payment.paidAt || !payment.expenseId) return;
    const booked = await this.prisma.expense.findFirst({
      where: { id: payment.expenseId, accountId },
      select: { date: true },
    });
    if (!booked) return;
    const candidates = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: true,
        source: 'notification',
        amount: payment.payoffAmount ?? payment.amount,
        currencyCode: plan.currencyCode,
        date: {
          gte: new Date(booked.date.getTime() - DUP_DAY_MS),
          lte: new Date(booked.date.getTime() + DUP_DAY_MS),
        },
        updatedAt: { gte: payment.paidAt, lte: new Date(payment.paidAt.getTime() + 60_000) },
      },
      select: { id: true, merchant: true, description: true },
    });
    const label = expensePayee({ merchant: plan.name });
    const folded = candidates.find((c) => expensePayee(c) === label);
    if (!folded) return;
    await this.prisma.expense.update({
      where: { id: folded.id },
      select: { id: true },
      data: { isDeleted: false, syncVersion: { increment: 1 } },
    });
  }

  /** The paid payment an expense was booked for, if any: the app offers to reopen it on delete. */
  async findByExpense(accountId: string, expenseId: string) {
    // The app addresses a row by its local id; the row may already be deleted.
    const expense = await this.prisma.expense.findFirst({
      where: { accountId, OR: [{ id: expenseId }, { clientId: expenseId }] },
      select: { id: true },
    });
    if (!expense) return { payment: null };
    const row = await this.prisma.installmentPayment.findFirst({
      where: { accountId, expenseId: expense.id, status: 'paid', plan: { status: { not: 'cancelled' } } },
      select: {
        id: true,
        seq: true,
        payoffId: true,
        plan: { select: { id: true, name: true, paymentCount: true } },
      },
      orderBy: { seq: 'asc' },
    });
    const payoffCount = row?.payoffId
      ? await this.prisma.installmentPayment.count({
          where: { accountId, payoffId: row.payoffId, status: 'paid' },
        })
      : 1;
    return {
      payment: row
        ? {
            planId: row.plan.id,
            paymentId: row.id,
            planName: row.plan.name,
            seq: row.seq,
            paymentCount: row.plan.paymentCount,
            payoffCount,
          }
        : null,
    };
  }

  async cancel(accountId: string, id: string) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id, accountId },
      select: { id: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    await this.prisma.$transaction([
      this.prisma.installmentPayment.updateMany({
        where: { planId: id, status: 'pending' },
        data: { status: 'skipped' },
      }),
      this.prisma.installmentPlan.update({ where: { id }, data: { status: 'cancelled' } }),
    ]);
    this.planChanged(accountId);
  }
}
