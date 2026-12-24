import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateInstallmentPlanDto, PayInstallmentDto, UpdateInstallmentPlanDto } from './dto';
import { ExpensesService } from '../expenses/expenses.service';
import { expensePayee, DUP_DAY_MS } from '../anomaly/anomaly-helpers.util';
import { CacheService } from '../../common/cache/cache.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { resolveExpenseCategoryId } from '../expenses/expense-category-resolver.util';
import { invalidateExpenseChatCache } from '../expenses/expense-cache.util';
import { ExpenseCreatedHooksService } from '../expenses/expense-created-hooks.service';
import { buildSchedule, formatDateOnly, parseDateOnly } from './installment-schedule.util';

type PlanWithPayments = Prisma.InstallmentPlanGetPayload<{ include: { payments: true } }>;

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
      const changed =
        !!e &&
        (Number(e.amount) !== Number(payment.amount) ||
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
    const schedule = buildSchedule(
      dto.totalAmount,
      dto.paymentCount,
      dto.intervalUnit,
      intervalCount,
      parseDateOnly(dto.firstDueDate),
    );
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
        totalAmount: dto.totalAmount,
        currencyCode: dto.currencyCode.toUpperCase(),
        paymentCount: dto.paymentCount,
        intervalUnit: dto.intervalUnit,
        intervalCount,
        firstDueDate: parseDateOnly(dto.firstDueDate),
        categoryId,
        payments: {
          create: schedule.map((p) => ({
            accountId,
            seq: p.seq,
            dueDate: p.dueDate,
            amount: p.amount,
          })),
        },
      },
      include: { payments: true },
    });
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

  /** Pending payments due in [from, to], summed per currency: the hook for safe-to-spend and the forecast. */
  async committedBetween(accountId: string, from: string, to: string) {
    const rows = await this.prisma.installmentPayment.findMany({
      where: {
        accountId,
        status: 'pending',
        dueDate: { gte: parseDateOnly(from), lte: parseDateOnly(to) },
        plan: { status: 'active' },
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
    const expenseId = randomUUID();

    await this.prisma.$transaction(async (tx) => {
      // CAS: a double tap flips the row once and books once.
      const flipped = await tx.installmentPayment.updateMany({
        // The amount is part of the guard: an edit landing meanwhile must not book the old figure.
        where: { id: paymentId, status: 'pending', amount: payment.amount },
        data: { status: 'paid', paidAt: new Date(), expenseId },
      });
      if (flipped.count === 0) throw new BadRequestException('Payment is not pending');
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
      const left = await tx.installmentPayment.count({ where: { planId, status: 'pending' } });
      if (left === 0) {
        await tx.installmentPlan.update({ where: { id: planId }, data: { status: 'completed' } });
      }
    });
    // The booked expense is a new expense like any other: the same post-create path as
    // ExpensesService.create — chat/user-context caches busted, then the created hooks
    // (anomaly check, family feed, ...). Both fire-and-forget, after the commit.
    invalidateExpenseChatCache(this.cacheService, accountId).catch(
      logFireAndForget(this.logger, 'InstallmentsService.invalidateExpenseChatCache'),
    );
    void this.createdHooks
      .onExpenseCreated(
        accountId,
        userId,
        { id: expenseId, amount: payment.amount, currencyCode: plan.currencyCode, source: 'manual' },
        [],
      )
      .catch(logFireAndForget(this.logger, 'InstallmentsService.onExpenseCreated'));
    return this.findOne(accountId, planId);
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
    return this.findOne(accountId, planId);
  }

  /**
   * Returns a paid payment to unpaid. While its expense exists only the LATEST paid payment can be
   * undone, and `removeExpense` says whether the expense goes too; a payment whose expense is already
   * deleted can be reopened whichever it is.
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
    const expense = payment.expenseId
      ? await this.prisma.expense.findFirst({
          where: { id: payment.expenseId, accountId, isDeleted: false },
          select: { id: true },
        })
      : null;
    if (expense) {
      if (plan.payments.some((p) => p.status === 'paid' && p.seq > payment.seq)) {
        throw new BadRequestException('Only the latest paid payment can be undone');
      }
      // Removal goes through the ordinary delete (privacy check, caches, alerts, split links) and
      // runs BEFORE the flip: if the flip then fails, the payment reads "expense deleted" and can be
      // reopened, whereas the other order would leave an unpaid payment that books twice.
      if (removeExpense) {
        await this.expensesService.remove(accountId, expense.id);
        await this.restoreFoldedNotification(accountId, plan, payment);
      }
    }
    await this.prisma.$transaction(async (tx) => {
      const flipped = await tx.installmentPayment.updateMany({
        where: {
          id: paymentId,
          status: 'paid',
          expenseId: payment.expenseId,
          plan: { status: { not: 'cancelled' } },
        },
        data: { status: 'pending', paidAt: null, expenseId: null },
      });
      if (flipped.count === 0) throw new BadRequestException('Payment cannot be undone');
      await tx.installmentPlan.updateMany({
        where: { id: planId, status: 'completed' },
        data: { status: 'active' },
      });
    });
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
        amount: payment.amount,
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
      select: { id: true, seq: true, plan: { select: { id: true, name: true, paymentCount: true } } },
    });
    return {
      payment: row
        ? {
            planId: row.plan.id,
            paymentId: row.id,
            planName: row.plan.name,
            seq: row.seq,
            paymentCount: row.plan.paymentCount,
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
  }
}
