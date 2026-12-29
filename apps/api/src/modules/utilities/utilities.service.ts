import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { UtilityKind, UtilitySummary, UtilityUnit } from '@budget/shared-types';
import { CacheService } from '../../common/cache/cache.service';
import { bumpChatCacheVersion } from '../../common/cache/chat-cache-key';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { UpsertUtilityReadingDto } from './dto';
import { currentViewerId } from '../../common/privacy/privacy-context';
import { compareUtilityBills, toUtilityBill, type UtilityBill } from './utility-bills.util';
import { normalizeBillDetails } from './utility-document.util';
import { billMonthDate, computeUtilityStats } from './utility-stats.util';

@Injectable()
export class UtilitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRateService: ExchangeRateService,
    private readonly cacheService: CacheService,
  ) {}

  private expenseWhere(accountId: string, idOrClientId: string) {
    return { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] };
  }

  async findForExpense(accountId: string, expenseIdOrClientId: string) {
    const row = await this.prisma.utilityReading.findFirst({
      where: { accountId, expense: this.expenseWhere(accountId, expenseIdOrClientId) },
      include: { expense: { select: { isPrivate: true, userId: true } } },
    });
    if (!row) return null;
    const { expense, ...reading } = row;
    // The bill names the seller, which a private expense hides from everyone but its author.
    return expense.isPrivate && expense.userId !== currentViewerId() ? { ...reading, bill: null } : reading;
  }

  async upsert(accountId: string, expenseIdOrClientId: string, dto: UpsertUtilityReadingDto) {
    const expense = await this.prisma.expense.findFirst({
      where: this.expenseWhere(accountId, expenseIdOrClientId),
      select: { id: true, amount: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    const amount = Number(expense.amount);
    // An older app sends none of the bill details: what is stored stays.
    const fixedCost =
      dto.fixedCost !== undefined
        ? dto.fixedCost
        : ((
            await this.prisma.utilityReading.findUnique({
              where: { expenseId: expense.id },
              select: { fixedCost: true },
            })
          )?.fixedCost ?? null);
    const fixed = fixedCost === null ? 0 : Number(fixedCost);
    if (dto.fixedCost != null && fixed >= amount) throw new BadRequestException('fixed_cost_too_large');
    if (!dto.periodStart !== !dto.periodEnd || (dto.periodStart && dto.periodEnd && dto.periodStart > dto.periodEnd)) {
      throw new BadRequestException('invalid_period');
    }
    const day = (v: string | null | undefined) => (v ? new Date(`${v}T00:00:00.000Z`) : v);
    const data = {
      kind: dto.kind,
      consumption: dto.consumption,
      unit: dto.unit,
      propertyLabel: dto.propertyLabel?.trim() || null,
      unitPrice: Math.round(((fixed < amount ? amount - fixed : amount) / dto.consumption) * 1e5) / 1e5,
      periodStart: day(dto.periodStart),
      periodEnd: day(dto.periodEnd),
      meterFrom: dto.meterFrom,
      meterTo: dto.meterTo,
      fixedCost: dto.fixedCost,
      bill:
        dto.bill === undefined
          ? undefined
          : dto.bill === null
            ? Prisma.DbNull
            : (normalizeBillDetails(dto.bill) as unknown as Prisma.InputJsonValue),
    };
    // The RESOLVED expense PK is written, never the raw param.
    const saved = await this.prisma.utilityReading.upsert({
      where: { expenseId: expense.id },
      create: { accountId, expenseId: expense.id, ...data },
      update: data,
    });
    // The chat caches `get_utility_bills` answers.
    await bumpChatCacheVersion(this.cacheService, accountId);
    return saved;
  }

  async remove(accountId: string, expenseIdOrClientId: string) {
    const reading = await this.findForExpense(accountId, expenseIdOrClientId);
    if (!reading) throw new NotFoundException('Utility reading not found');
    await this.prisma.utilityReading.delete({ where: { id: reading.id } });
    await bumpChatCacheVersion(this.cacheService, accountId);
    return { success: true };
  }

  /**
   * Bills for the AI chat, newest first, with the two latest of each kind already compared: the model
   * words the answer, it never computes. The result is cached per account, so private expenses are out
   * for everybody. Amounts stay in each bill's own currency and only same-currency bills are compared.
   */
  async getBills(accountId: string, kind?: UtilityKind, limit = 24) {
    const rows = await this.prisma.utilityReading.findMany({
      where: {
        accountId,
        ...(kind ? { kind } : {}),
        expense: { accountId, isDeleted: false, isPlanned: false, isPrivate: false },
      },
      include: { expense: { select: { id: true, amount: true, currencyCode: true, date: true } } },
      orderBy: { expense: { date: 'desc' } },
      take: limit,
    });
    const bills = rows.map(toUtilityBill).sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    const latest = new Map<string, UtilityBill[]>();
    for (const b of bills) {
      const key = `${b.kind}|${b.property ?? ''}`;
      latest.set(key, [...(latest.get(key) ?? []), b]);
    }
    return {
      bills,
      comparisons: [...latest.values()].flatMap(([now, before]) => {
        const c = before && compareUtilityBills(now, before);
        return c ? [c] : [];
      }),
    };
  }

  /** Display currency comes from the caller, never from a row. */
  async getSummary(accountId: string, baseCurrency = 'USD', property?: string): Promise<UtilitySummary> {
    const rows = await this.prisma.utilityReading.findMany({
      where: { accountId, expense: { accountId, isDeleted: false, isPlanned: false } },
      include: { expense: { select: { amount: true, currencyCode: true, date: true } } },
    });
    const properties = [...new Set(rows.map((r) => r.propertyLabel).filter((p): p is string => !!p))].sort();
    const scoped = property ? rows.filter((r) => r.propertyLabel === property) : rows;
    const rates = scoped.some((r) => r.expense.currencyCode !== baseCurrency)
      ? await getRatesSafe(this.exchangeRateService, baseCurrency)
      : null;
    let fxApproximate = false;
    const kinds = computeUtilityStats(
      scoped.map((r) => {
        const cost = convertAmount(Number(r.expense.amount), r.expense.currencyCode, baseCurrency, rates);
        if (cost === null) fxApproximate = true;
        const amount = Number(r.expense.amount);
        // An amount edited below the stored fixed part makes that part meaningless.
        const fixed = r.fixedCost !== null && Number(r.fixedCost) < amount ? Number(r.fixedCost) : null;
        return {
          date: billMonthDate(r.periodStart, r.periodEnd, r.expense.date),
          kind: r.kind as UtilityKind,
          unit: r.unit as UtilityUnit,
          consumption: Number(r.consumption),
          cost,
          fixedCost: cost === null || fixed === null ? null : (cost * fixed) / amount,
        };
      }),
    );
    return { currencyCode: baseCurrency, fxApproximate, kinds, properties };
  }
}
