import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { financialMonth } from '../../common/utils/financial-month';
import { addCycle, addPeriod, isoDay, isWithinSeriesEnd, startOfDay, type BillingCycle } from '../../common/utils/cash-flow-dates';
import { matchPayments } from '../../common/utils/service-payments';
import type { BillChecklistItem, BillRecordPrefill, BillsChecklistResponse } from '@budget/shared-types';
import { resolveBills, type BillInput, type BillExpense } from './bills-checklist.util';

const MAX_EXPENSES = 2000;

function subtractCycle(date: Date, cycle: BillingCycle): Date {
  const prev = new Date(date);
  if (cycle === 'weekly') prev.setDate(prev.getDate() - 7);
  else if (cycle === 'monthly') prev.setMonth(prev.getMonth() - 1);
  else if (cycle === 'quarterly') prev.setMonth(prev.getMonth() - 3);
  else prev.setFullYear(prev.getFullYear() - 1);
  return prev;
}

/**
 * "What is left to pay this month": subscriptions, recurring series, instalment
 * payments and borrowed debts of the account's financial month, each ticked
 * only when a booked expense matches it. Computed per request, no table of its
 * own. See docs/contracts/monthly-bills-checklist.md.
 */
@Injectable()
export class BillsChecklistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  async getChecklist(accountId: string, base: string, now: Date = new Date()): Promise<BillsChecklistResponse> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true, monthAnchorDay: true },
    });
    if ((account?.encryptionTier ?? 0) >= 2) {
      return { encryptionRestricted: true, baseCurrency: base } as BillsChecklistResponse;
    }
    const today = startOfDay(now);
    const { start, end } = financialMonth(now, account?.monthAnchorDay ?? null);
    const periodStart = startOfDay(start);
    const periodEnd = startOfDay(end);
    const rates = await getRatesSafe(this.exchangeRateService, base);
    let fxApproximate = false;
    const toBase = (amount: number, currency: string): number | null => {
      const v = convertAmount(amount, currency, base, rates);
      if (currency !== base) fxApproximate = true;
      if (v === null) fxApproximate = true;
      return v;
    };

    const [subs, recurring, payments, borrowed, expenses] = await Promise.all([
      this.prisma.userSubscription.findMany({
        where: { accountId, isActive: true },
        select: { id: true, name: true, amount: true, currencyCode: true, billingCycle: true, nextRenewalDate: true, categoryId: true },
      }),
      this.prisma.expense.findMany({
        where: {
          accountId, isRecurring: true, isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE,
          recurringId: { not: null }, recurringPeriod: { in: ['monthly', 'yearly'] },
        },
        select: { id: true, recurringId: true, recurringPeriod: true, recurringEndsOn: true, date: true, amount: true, currencyCode: true, description: true, merchant: true, categoryId: true, encryptedPayload: true },
        orderBy: { date: 'desc' },
      }),
      this.prisma.installmentPayment.findMany({
        where: { accountId, dueDate: { gte: periodStart, lte: periodEnd }, status: { in: ['pending', 'paid'] }, plan: { status: 'active' } },
        select: { id: true, planId: true, dueDate: true, amount: true, status: true, expenseId: true, plan: { select: { name: true, currencyCode: true, categoryId: true } } },
      }),
      this.prisma.income.findMany({
        where: { accountId, isDeleted: false, isDebt: true, debtDueDate: { not: null, lte: periodEnd } },
        select: { id: true, amount: true, currencyCode: true, debtDueDate: true, debtContactName: true },
      }),
      this.prisma.expense.findMany({
        where: {
          accountId, isDeleted: false, isPlanned: false, isDebtRepayment: false, ...EXCLUDE_SPLIT_RECEIVABLE,
          date: { gte: periodStart, lte: new Date(periodEnd.getTime() + 86_399_999) },
        },
        select: { id: true, amount: true, currencyCode: true, date: true, description: true, merchant: true, categoryId: true, recurringId: true, isRecurring: true, isDebt: true, isPrivate: true },
        orderBy: { date: 'asc' },
        take: MAX_EXPENSES,
      }),
    ]);

    const meta = new Map<string, { source: BillChecklistItem['source']; route: string; recordPrefill?: BillRecordPrefill }>();
    const bills: BillInput[] = [];
    const add = (
      key: string, source: BillChecklistItem['source'], route: string, label: string, dueDate: Date, amount: number, currency: string,
      categoryId?: string | null, recurring?: { recurringId: string; recordPrefill: BillRecordPrefill },
    ) => {
      const v = toBase(amount, currency);
      if (v === null) return;
      meta.set(key, { source, route, ...(recurring ? { recordPrefill: recurring.recordPrefill } : {}) });
      bills.push({
        key, label, dueDate, amount: v, currencyCode: base, categoryId,
        ...(recurring ? { anyAmount: true, recurringId: recurring.recurringId } : {}),
      });
    };

    for (const s of subs) {
      const cycle = s.billingCycle as BillingCycle;
      if (cycle === 'weekly') continue;
      // A renewal already booked has advanced nextRenewalDate, so look one cycle back as well.
      let cur = startOfDay(new Date(s.nextRenewalDate));
      for (let prev = subtractCycle(cur, cycle); prev >= periodStart; prev = subtractCycle(cur, cycle)) cur = prev;
      for (; cur <= periodEnd; cur = addCycle(cur, cycle)) {
        if (cur >= periodStart) add(`sub:${s.id}:${isoDay(cur)}`, 'subscription', '/subscriptions', s.name, cur, Number(s.amount), s.currencyCode, s.categoryId);
      }
    }
    // A series with a payment tied to an active service plan is that plan: its next dates are the plan's.
    const ties = payments.length || recurring.length
      ? await this.prisma.installmentPayment.findMany({
          where: { accountId, status: 'paid', expenseId: { not: null } },
          select: { expenseId: true, plan: { select: { service: true, status: true } } },
        })
      : [];
    const planExpenses = ties.flatMap((x) => (x.plan.service && x.plan.status === 'active' && x.expenseId ? [x.expenseId] : []));
    const covered = planExpenses.length && recurring.length
      ? await this.prisma.expense.findMany({
          where: { accountId, id: { in: planExpenses }, recurringId: { not: null } },
          select: { recurringId: true },
        })
      : [];
    const seen = new Set(covered.map((x) => x.recurringId as string));
    for (const t of recurring) {
      if (!t.recurringId || seen.has(t.recurringId)) continue;
      seen.add(t.recurringId);
      const label = t.description || t.merchant || '';
      const period = t.recurringPeriod as string;
      // An E2EE row's plaintext columns are blanked; never prefill them.
      const plain = !t.encryptedPayload;
      const recordPrefill: BillRecordPrefill = {
        amount: Number(t.amount),
        currencyCode: t.currencyCode,
        recurringId: t.recurringId,
        recurringPeriod: period as BillRecordPrefill['recurringPeriod'],
        ...(plain && t.description ? { description: t.description } : {}),
        ...(plain && t.merchant ? { merchant: t.merchant } : {}),
        ...(t.categoryId ? { categoryId: t.categoryId } : {}),
      };
      const recorded = startOfDay(new Date(t.date));
      // The recorded payment itself is listed even when it was entered after the series' end.
      for (let cur = recorded; cur <= periodEnd && (cur === recorded || isWithinSeriesEnd(cur, t.recurringEndsOn)); cur = addPeriod(cur, period)) {
        if (cur >= periodStart) {
          add(`rec:${t.recurringId}:${isoDay(cur)}`, 'recurring', `/expense/${t.id}`, label, cur, Number(t.amount), t.currencyCode, t.categoryId,
            { recurringId: t.recurringId, recordPrefill });
        }
      }
    }

    const resolved = resolveBills(
      bills,
      expenses.flatMap((e): BillExpense[] => {
        const v = toBase(Number(e.amount), e.currencyCode);
        return v === null ? [] : [{ id: e.id, amount: v, currencyCode: base, date: startOfDay(new Date(e.date)), description: e.description, merchant: e.merchant, categoryId: e.categoryId, recurringId: e.recurringId }];
      }),
      today, periodStart, periodEnd,
    );

    let items: BillChecklistItem[] = resolved.map((r) => ({
      key: r.key, source: meta.get(r.key)!.source, route: meta.get(r.key)!.route, label: r.label,
      dueDate: isoDay(r.dueDate), amount: round(r.amount), status: r.status,
      ...(r.paidExpenseId ? { paidExpenseId: r.paidExpenseId } : {}),
      ...(r.suggestedExpenseId ? { suggestedExpenseId: r.suggestedExpenseId } : {}),
      ...(meta.get(r.key)!.recordPrefill && r.status !== 'paid' ? { recordPrefill: meta.get(r.key)!.recordPrefill } : {}),
    }));

    // A payment with no expense tied to it: the recorded expense that looks like it, for the user to tie. Never a tick.
    const loose = payments.filter((p) => !p.expenseId);
    const tied = new Set(ties.map((x) => x.expenseId));
    const links = new Map(
      matchPayments(
        loose.map((p) => ({ id: p.id, dueDate: p.dueDate, amount: Number(p.amount), currencyCode: p.plan.currencyCode })),
        expenses
          .filter((e) => !tied.has(e.id) && !e.isDebt && !e.isPrivate)
          .map((e) => ({ id: e.id, date: e.date, amount: Number(e.amount), currencyCode: e.currencyCode, repeats: e.isRecurring, title: e.merchant || e.description || '' })),
      ).map((m) => [m.payment.id, m.expense]),
    );

    // Instalment payments carry their own paid state (the booked expense id).
    for (const p of payments) {
      const v = toBase(Number(p.amount), p.plan.currencyCode);
      if (v === null) continue;
      const due = startOfDay(new Date(p.dueDate));
      const found = links.get(p.id);
      items.push({
        key: `inst:${p.id}`, source: 'installment', route: `/installments/${p.planId}`, label: p.plan.name,
        dueDate: isoDay(due), amount: round(v),
        status: p.status === 'paid' ? 'paid' : due < today ? 'overdue' : 'due',
        ...(p.status === 'paid' && p.expenseId ? { paidExpenseId: p.expenseId } : {}),
        ...(found
          ? {
              link: {
                planId: p.planId, paymentId: p.id, expenseId: found.id, title: found.title,
                date: isoDay(startOfDay(found.date)), amount: found.amount, currencyCode: found.currencyCode, repeats: found.repeats,
              },
            }
          : {}),
      });
    }

    // The same money under a plan and as a repeating expense is one bill: the plan's row stays.
    const inPlan = new Set(payments.flatMap((p) => p.expenseId ?? links.get(p.id)?.id ?? []));
    items = items.filter((i) => !(i.source === 'recurring' && i.paidExpenseId && inPlan.has(i.paidExpenseId)));

    // Borrowed debts: remaining balance, overdue ones from earlier periods stay visible.
    if (borrowed.length > 0) {
      const repayments = await this.prisma.expense.findMany({
        where: { accountId, isDeleted: false, isDebtRepayment: true, relatedDebtIncomeId: { in: borrowed.map((b) => b.id) } },
        select: { relatedDebtIncomeId: true, amount: true },
      });
      const repaid = new Map<string, number>();
      for (const r of repayments) {
        if (r.relatedDebtIncomeId) repaid.set(r.relatedDebtIncomeId, (repaid.get(r.relatedDebtIncomeId) ?? 0) + Number(r.amount));
      }
      for (const b of borrowed) {
        const remaining = Number(b.amount) - (repaid.get(b.id) ?? 0);
        const v = remaining > 0 ? toBase(remaining, b.currencyCode) : null;
        if (v === null || !b.debtDueDate) continue;
        const due = startOfDay(new Date(b.debtDueDate));
        items.push({
          key: `debt:${b.id}`, source: 'debt', route: '/debts', label: b.debtContactName ?? '',
          dueDate: isoDay(due), amount: round(v), status: due < today ? 'overdue' : 'due',
        });
      }
    }

    items.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.label.localeCompare(b.label));
    const open = items.filter((i) => i.status !== 'paid');
    return {
      baseCurrency: base,
      periodStart: isoDay(periodStart),
      periodEnd: isoDay(periodEnd),
      items,
      totalRemaining: round(open.reduce((s, i) => s + i.amount, 0)),
      paidCount: items.length - open.length,
      dueCount: open.length,
      fxApproximate,
    };
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
