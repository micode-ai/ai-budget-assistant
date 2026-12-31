import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateUserSubscriptionDto, UpdateUserSubscriptionDto } from './dto';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { policyRenewalDate } from './policy-renewal.util';
import { addCycle, type BillingCycle } from '../../common/utils/cash-flow-dates';

type UserSubscriptionRow = Prisma.UserSubscriptionGetPayload<object>;

import { resolveExpenseCategoryId } from '../expenses/expense-category-resolver.util';
@Injectable()
export class UserSubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRates: ExchangeRateService,
  ) {}

  private computeMonthlyEquivalent(amount: number, billingCycle: string): number {
    switch (billingCycle) {
      case 'yearly':
        return amount / 12;
      case 'quarterly':
        return amount / 3;
      case 'weekly':
        return amount * (52 / 12);
      default:
        return amount;
    }
  }

  private computeDaysUntilRenewal(nextRenewalDate: Date): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const renewal = new Date(nextRenewalDate);
    renewal.setHours(0, 0, 0, 0);
    return Math.round((renewal.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  private mapSubscription(sub: UserSubscriptionRow) {
    return {
      id: sub.id,
      accountId: sub.accountId,
      name: sub.name,
      amount: Number(sub.amount),
      currencyCode: sub.currencyCode,
      billingCycle: sub.billingCycle,
      nextRenewalDate: sub.nextRenewalDate instanceof Date
        ? sub.nextRenewalDate.toISOString().split('T')[0]
        : String(sub.nextRenewalDate),
      renewalDay: sub.renewalDay ?? null,
      categoryId: sub.categoryId ?? null,
      notes: sub.notes ?? null,
      detectedFrom: sub.detectedFrom ?? null,
      isActive: sub.isActive,
      cancelledAt: sub.cancelledAt instanceof Date ? sub.cancelledAt.toISOString().split('T')[0] : null,
      policyType: sub.policyType ?? null,
      policyNumber: sub.policyNumber ?? null,
      policyRenewalDate: sub.policyRenewalDate ? sub.policyRenewalDate.toISOString().split('T')[0] : null,
      renewalDate: policyRenewalDate(sub, new Date())?.toISOString().split('T')[0] ?? null,
      vehicleId: sub.vehicleId ?? null,
      monthlyEquivalent: Math.round(this.computeMonthlyEquivalent(Number(sub.amount), sub.billingCycle) * 100) / 100,
      daysUntilRenewal: this.computeDaysUntilRenewal(sub.nextRenewalDate),
      createdAt: sub.createdAt instanceof Date ? sub.createdAt.toISOString() : String(sub.createdAt),
      updatedAt: sub.updatedAt instanceof Date ? sub.updatedAt.toISOString() : String(sub.updatedAt),
    };
  }

  /**
   * What the active policies cost per year in the caller's currency, and that as a share of the
   * last 12 months of income. Loans are not income. An unknown rate excludes the row.
   */
  async insuranceSummary(accountId: string, currencyCode: string) {
    const since = new Date();
    since.setUTCFullYear(since.getUTCFullYear() - 1);
    const [policies, incomes, rates] = await Promise.all([
      this.prisma.userSubscription.findMany({
        where: { accountId, isActive: true, policyType: { not: null } },
      }),
      this.prisma.income.findMany({
        where: {
          accountId,
          isDeleted: false,
          isDebt: false,
          isDebtRepayment: false,
          isSplitReceivable: false,
          date: { gt: since, lte: new Date() },
        },
        select: { amount: true, currencyCode: true },
      }),
      getRatesSafe(this.exchangeRates, currencyCode),
    ]);

    let yearlyTotal = 0;
    let excludedCount = 0;
    for (const p of policies) {
      const yearly = this.computeMonthlyEquivalent(Number(p.amount), p.billingCycle) * 12;
      const converted = convertAmount(yearly, p.currencyCode, currencyCode, rates);
      if (converted === null) excludedCount++;
      else yearlyTotal += converted;
    }
    let income = 0;
    let incomeExcluded = false;
    for (const i of incomes) {
      const converted = convertAmount(Number(i.amount), i.currencyCode, currencyCode, rates);
      if (converted === null) incomeExcluded = true;
      else income += converted;
    }

    return {
      currencyCode,
      yearlyTotal: Math.round(yearlyTotal * 100) / 100,
      policyCount: policies.length,
      excludedCount,
      incomeLast12Months: Math.round(income * 100) / 100,
      // A share against a partial income would overstate it, so none is given then.
      incomeShare: income > 0 && !incomeExcluded ? Math.round((yearlyTotal / income) * 1000) / 10 : null,
      fxApproximate: excludedCount > 0 || incomeExcluded,
    };
  }

  async findAll(accountId: string) {
    const subs = await this.prisma.userSubscription.findMany({
      where: { accountId },
      orderBy: [{ isActive: 'desc' }, { nextRenewalDate: 'asc' }],
    });
    return subs.map((s) => this.mapSubscription(s));
  }

  /**
   * The category inside THIS account, or null (ABA-809). The renewal cron copies it onto
   * every expense it books, so a raw id once let another account's category ride along.
   */
  private async resolveCategory(accountId: string, categoryId: string | null | undefined): Promise<string | null> {
    if (!categoryId) return null;
    return resolveExpenseCategoryId(this.prisma, categoryId, accountId, 'expense');
  }

  /** A vehicle link is only for a car policy, and only to a live vehicle of THIS account. */
  private async resolveVehicle(
    accountId: string,
    vehicleId: string | null | undefined,
    policyType: string | null | undefined,
    currentVehicleId: string | null = null,
  ): Promise<string | null> {
    if (!vehicleId) return null;
    if (policyType !== 'car') throw new BadRequestException('Only a car policy can be linked to a vehicle');
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, accountId, isDeleted: false },
      select: { id: true, archivedAt: true },
    });
    // An archived vehicle keeps the link it has but takes no new one.
    if (!vehicle || (vehicle.archivedAt && vehicle.id !== currentVehicleId)) {
      throw new BadRequestException('Unknown vehicle');
    }
    return vehicle.id;
  }

  async create(accountId: string, dto: CreateUserSubscriptionDto) {
    const sub = await this.prisma.userSubscription.create({
      data: {
        accountId,
        name: dto.name,
        amount: dto.amount,
        currencyCode: dto.currencyCode,
        billingCycle: dto.billingCycle,
        nextRenewalDate: new Date(dto.nextRenewalDate),
        categoryId: await this.resolveCategory(accountId, dto.categoryId),
        notes: dto.notes ?? null,
        detectedFrom: dto.detectedFrom ?? null,
        policyType: dto.policyType ?? null,
        policyNumber: dto.policyNumber || null,
        policyRenewalDate: dto.policyRenewalDate ? new Date(dto.policyRenewalDate) : null,
        vehicleId: await this.resolveVehicle(accountId, dto.vehicleId, dto.policyType),
      },
    });
    return this.mapSubscription(sub);
  }

  async update(accountId: string, id: string, dto: UpdateUserSubscriptionDto) {
    const existing = await this.prisma.userSubscription.findFirst({ where: { id, accountId } });
    if (!existing) throw new NotFoundException('Subscription not found');

    const data: Prisma.UserSubscriptionUncheckedUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.amount !== undefined) data.amount = dto.amount;
    if (dto.currencyCode !== undefined) data.currencyCode = dto.currencyCode;
    if (dto.billingCycle !== undefined) data.billingCycle = dto.billingCycle;
    // The edit form always sends the date, so only a different one is a new choice of day.
    let renewalDay = existing.renewalDay;
    if (dto.nextRenewalDate !== undefined) {
      const chosen = new Date(dto.nextRenewalDate);
      data.nextRenewalDate = chosen;
      if (chosen.getTime() !== existing.nextRenewalDate.getTime()) {
        renewalDay = null;
        data.renewalDay = null;
      }
    }
    if ('categoryId' in dto) data.categoryId = await this.resolveCategory(accountId, dto.categoryId);
    if ('notes' in dto) data.notes = dto.notes ?? null;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.policyType !== undefined) data.policyType = dto.policyType;
    if (dto.policyNumber !== undefined) data.policyNumber = dto.policyNumber || null;
    if (dto.policyRenewalDate !== undefined) {
      data.policyRenewalDate = dto.policyRenewalDate ? new Date(dto.policyRenewalDate) : null;
    }
    const policyType = dto.policyType !== undefined ? dto.policyType : existing.policyType;
    if (dto.vehicleId !== undefined) data.vehicleId = await this.resolveVehicle(accountId, dto.vehicleId, policyType, existing.vehicleId);
    else if (dto.policyType !== undefined && policyType !== 'car') data.vehicleId = null;
    // The end date feeds the savings tally: stamp it when a row goes inactive, clear it on re-activation.
    if (dto.isActive === false && existing.isActive) {
      data.cancelledAt = dto.cancelledAt ? new Date(dto.cancelledAt) : new Date(new Date().toISOString().split('T')[0]);
    } else if (dto.isActive === true) {
      data.cancelledAt = null;
    } else if (dto.cancelledAt !== undefined && !existing.isActive) {
      data.cancelledAt = new Date(dto.cancelledAt);
    }

    // Nothing was charged while it was cancelled: left in the past, the date would make the renewal
    // cron book one missed period a day until it caught up (ABA-1010).
    if (dto.isActive === true && !existing.isActive) {
      const today = new Date(new Date().toISOString().split('T')[0]);
      let next = dto.nextRenewalDate !== undefined ? new Date(dto.nextRenewalDate) : existing.nextRenewalDate;
      const day = renewalDay ?? next.getDate();
      const cycle = (dto.billingCycle ?? existing.billingCycle) as BillingCycle;
      while (next < today) next = addCycle(next, cycle, day);
      data.nextRenewalDate = next;
      data.renewalDay = cycle === 'weekly' ? null : day;
    }

    const sub = await this.prisma.userSubscription.update({ where: { id }, data });
    return this.mapSubscription(sub);
  }

  async remove(accountId: string, id: string) {
    const existing = await this.prisma.userSubscription.findFirst({ where: { id, accountId } });
    if (!existing) throw new NotFoundException('Subscription not found');
    await this.prisma.userSubscription.delete({ where: { id } });
    return { success: true };
  }
}
