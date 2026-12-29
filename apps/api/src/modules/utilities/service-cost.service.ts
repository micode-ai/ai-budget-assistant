import { Injectable } from '@nestjs/common';
import type { ServiceCostSummary, ServiceKind } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { serviceCosts } from '../../common/utils/service-payments';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';

const MONTHS = 12;

/**
 * What each household service cost over the last 12 months, by the month it was paid. Unlike the unit-price
 * statistics it needs no consumption: plan payments and plain expenses in the bills category count too.
 */
@Injectable()
export class ServiceCostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  async getCosts(accountId: string, baseCurrency = 'USD', property?: string, now = new Date()): Promise<ServiceCostSummary> {
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1));
    const payments = await this.prisma.installmentPayment.findMany({
      where: {
        accountId,
        status: 'paid',
        plan: { service: { not: null }, ...(property ? { propertyLabel: property } : {}) },
        // An expense is dated when paid, which may be on the other side of the range's edge.
        OR: [{ expenseId: { not: null } }, { dueDate: { gte: from, lte: now } }],
      },
      select: { id: true, dueDate: true, amount: true, expenseId: true, plan: { select: { service: true, currencyCode: true } } },
    });
    const linked = payments.flatMap((p) => (p.expenseId ? [p.expenseId] : []));
    const rows = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: false,
        isPlanned: false,
        ...EXCLUDE_SPLIT_RECEIVABLE,
        date: { gte: from, lte: now },
        OR: [
          { id: { in: linked } },
          { utilityReading: property ? { is: { propertyLabel: property } } : { isNot: null } },
          // A plain bill has no property, so it cannot be put under one.
          ...(property
            ? []
            : [{ category: { OR: [{ systemKey: 'billsAndUtilities' }, { parent: { systemKey: 'billsAndUtilities' } }] } }]),
        ],
      },
      select: { id: true, date: true, amount: true, currencyCode: true, utilityReading: { select: { kind: true } } },
    });
    const needsRates = [...rows.map((r) => r.currencyCode), ...payments.map((p) => p.plan.currencyCode)].some((c) => c !== baseCurrency);
    const rates = needsRates ? await getRatesSafe(this.exchangeRateService, baseCurrency) : null;
    let fxApproximate = false;
    const services = serviceCosts(
      payments.map((p) => ({
        id: p.id,
        dueDate: p.dueDate,
        amount: Number(p.amount),
        currencyCode: p.plan.currencyCode,
        service: p.plan.service as string,
        expenseId: p.expenseId,
      })),
      rows.map((r) => ({
        id: r.id,
        date: r.date,
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        readingKind: r.utilityReading?.kind ?? null,
      })),
      (amount, currency) => {
        const value = convertAmount(amount, currency, baseCurrency, rates);
        if (value === null) fxApproximate = true;
        return value;
      },
      !property,
    );
    return {
      currencyCode: baseCurrency,
      fxApproximate,
      total: Math.round(services.reduce((sum, s) => sum + s.total, 0) * 100) / 100,
      services: services.map((s) => ({ ...s, service: s.service as ServiceKind })),
    };
  }
}
