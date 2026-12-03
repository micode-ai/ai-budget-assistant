import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateInstallmentPlanDto, PayInstallmentDto } from './dto';
import { buildSchedule, formatDateOnly, parseDateOnly } from './installment-schedule.util';

type PlanWithPayments = Prisma.InstallmentPlanGetPayload<{ include: { payments: true } }>;

@Injectable()
export class InstallmentsService {
  constructor(private readonly prisma: PrismaService) {}

  toResponse(plan: PlanWithPayments) {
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
      })),
    };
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
    if (dto.categoryId) {
      const cat = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, accountId },
        select: { id: true },
      });
      if (!cat) throw new BadRequestException('Unknown category');
    }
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
        categoryId: dto.categoryId ?? null,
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
    return plans.map((p) => this.toResponse(p));
  }

  async findOne(accountId: string, id: string) {
    const plan = await this.prisma.installmentPlan.findFirst({
      where: { id, accountId },
      include: { payments: true },
    });
    if (!plan) throw new NotFoundException('Installment plan not found');
    return this.toResponse(plan);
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
    const date = dto.date ? parseDateOnly(dto.date) : parseDateOnly(formatDateOnly(new Date()));
    const expenseId = randomUUID();

    await this.prisma.$transaction(async (tx) => {
      // CAS: a double tap flips the row once and books once.
      const flipped = await tx.installmentPayment.updateMany({
        where: { id: paymentId, status: 'pending' },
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
    return this.findOne(accountId, planId);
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
