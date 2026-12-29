import { Injectable, NotFoundException } from '@nestjs/common';
import type { ServiceCostSummary, ServiceKind } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { detectService, normalizeBillText } from '../../common/utils/detect-service';
import { serviceCosts } from '../../common/utils/service-payments';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';

const MONTHS = 12;

const expenseKey = (id: string) => `e:${id}`;

/**
 * What a choice is remembered under for the supplier's other bills. A bank notification without a merchant has the
 * same text for everybody, so it is never remembered.
 */
function supplierKey(e: { merchant: string | null; description: string | null; source: string }): string | null {
  const name = normalizeBillText(e.merchant) || (e.source === 'notification' ? '' : normalizeBillText(e.description));
  return name ? `p:${name.slice(0, 200)}` : null;
}

/**
 * What each household service cost over the last 12 months, by the month it was paid. Unlike the unit-price
 * statistics it needs no consumption: plan payments and plain expenses count too.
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
      select: { id: true, dueDate: true, amount: true, expenseId: true, plan: { select: { service: true, currencyCode: true, name: true } } },
    });
    const linked = new Set(payments.flatMap((p) => (p.expenseId ? [p.expenseId] : [])));
    const [all, rules] = await Promise.all([
      this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          isPlanned: false,
          isDebt: false,
          isDebtRepayment: false,
          ...EXCLUDE_SPLIT_RECEIVABLE,
          date: { gte: from, lte: now },
          // Only a reading or a plan names a property, so a plain bill cannot be put under one.
          ...(property ? { OR: [{ id: { in: [...linked] } }, { utilityReading: { is: { propertyLabel: property } } }] } : {}),
        },
        select: {
          id: true, date: true, amount: true, currencyCode: true, merchant: true, description: true, source: true,
          utilityReading: { select: { kind: true } },
          category: { select: { systemKey: true, parent: { select: { systemKey: true } } } },
        },
      }),
      this.prisma.billServiceRule.findMany({ where: { accountId }, select: { key: true, service: true } }),
    ]);
    const chosen = new Map(rules.map((r) => [r.key, r.service]));
    const rows = all.flatMap((e) => {
      const inBills = [e.category?.systemKey, e.category?.parent?.systemKey].includes('billsAndUtilities');
      const supplier = supplierKey(e);
      const row = {
        id: e.id,
        date: e.date,
        amount: Number(e.amount),
        currencyCode: e.currencyCode,
        title: e.merchant || e.description || '',
        chosen: chosen.get(expenseKey(e.id)) ?? null,
        readingKind: e.utilityReading?.kind ?? null,
        supplier: (supplier && chosen.get(supplier)) ?? null,
        detected: detectService(e.merchant, e.description, inBills),
        inBills,
      };
      return inBills || linked.has(e.id) || row.chosen || row.readingKind || row.supplier || row.detected ? [row] : [];
    });
    const needsRates = [...rows.map((r) => r.currencyCode), ...payments.map((p) => p.plan.currencyCode)].some((c) => c !== baseCurrency);
    const rates = needsRates ? await getRatesSafe(this.exchangeRateService, baseCurrency) : null;
    let fxApproximate = false;
    const { services, ignored } = serviceCosts(
      payments.map((p) => ({
        id: p.id,
        dueDate: p.dueDate,
        amount: Number(p.amount),
        currencyCode: p.plan.currencyCode,
        service: p.plan.service as string,
        name: p.plan.name,
        expenseId: p.expenseId,
      })),
      rows,
      (amount, currency) => {
        const value = convertAmount(amount, currency, baseCurrency, rates);
        if (value === null) fxApproximate = true;
        return value;
      },
    );
    return {
      currencyCode: baseCurrency,
      fxApproximate,
      total: Math.round(services.reduce((sum, s) => sum + s.total, 0) * 100) / 100,
      services: services.map((s) => ({ ...s, service: s.service as ServiceKind })),
      ignored,
    };
  }

  /**
   * The user says what a bill is for. Remembered for this expense and, as the newest answer, for the supplier's
   * other bills. `null` goes back to reading the name.
   */
  async setService(accountId: string, userId: string, rawId: string, service: string | null): Promise<{ success: boolean }> {
    const expense = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        AND: [{ OR: [{ id: rawId }, { clientId: rawId }] }, { OR: [{ isPrivate: false }, { userId }] }],
      },
      select: { id: true, merchant: true, description: true, source: true, isPrivate: true, encryptedPayload: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    // A supplier key is text other members could read, and it is ciphertext on an encrypted row.
    const supplier = expense.isPrivate || expense.encryptedPayload ? null : supplierKey(expense);
    const keys = [expenseKey(expense.id), ...(supplier ? [supplier] : [])];
    await this.prisma.$transaction([
      this.prisma.billServiceRule.deleteMany({ where: { accountId, key: { in: keys } } }),
      ...(service ? [this.prisma.billServiceRule.createMany({ data: keys.map((key) => ({ accountId, key, service })), skipDuplicates: true })] : []),
    ]);
    return { success: true };
  }
}
