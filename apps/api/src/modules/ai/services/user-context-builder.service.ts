import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { CategoriesService } from '../../categories/categories.service';
import { DebtsService } from '../../debts/debts.service';
import { financialMonth, shiftFinancialMonth } from '../../../common/utils/financial-month';
import { EXPENSE_NO_BLOB } from '../../../common/utils/expense-select';

const UC_TTL_SEC = 60;
export const ucKey = (accountId: string) => `uc:${accountId}`;

export interface UserContext {
  totalSpentThisMonth: number;
  monthlyBudget: number;
  topCategories: { name: string; amount: number }[];
  recentExpenses: { description: string; amount: number; category?: string; items?: { description: string; totalPrice: number }[] }[];
  tags: { name: string }[];
  projects: { name: string; spent: number }[];
  topItems: { description: string; totalSpent: number; count: number }[];
  savingsGoals: { id: string; name: string; targetAmount: number; currentAmount: number; currencyCode: string; deadline: string; status: string }[];
  categoryNames: string[];
  activeDebts: { id: string; type: 'lent' | 'borrowed'; contactName: string; remainingAmount: number; currencyCode: string; status: string }[];
  /**
   * False only when the account (or user) has no expense or income at all, ever (ABA-736).
   * Optional so a context cached before this field existed reads as "has data" — the
   * safe side, which leaves the prompt exactly as it was.
   */
  hasAnyTransactions?: boolean;
  /**
   * `YYYY-MM-DD` the account's financial month began, when it is anchored (ABA-792);
   * absent for a calendar month. `totalSpentThisMonth` counts from this day.
   */
  monthStart?: string;
  /** The previous financial month, `YYYY-MM-DD`, only when anchored (ABA-795) — "last month" for the tools. */
  previousMonthStart?: string;
  previousMonthEnd?: string;
}

interface ExpenseWithCategory {
  amount: unknown;
  description: string | null;
  accountId?: string;
  category?: { name: string } | null;
  categorySplits?: Array<{ amount: unknown; category?: { name: string } | null }>;
  items?: Array<{ description: string; totalPrice: unknown; quantity: unknown }>;
}

interface BudgetRecord {
  period: string;
  categoryAllocations: Array<unknown>;
  amount: unknown;
}

@Injectable()
export class UserContextBuilder {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly categoriesService: CategoriesService,
    private readonly debtsService: DebtsService,
  ) {}

  async build(userId: string, accountId?: string): Promise<UserContext> {
    if (accountId) {
      const cached = await this.cache.get<UserContext>(ucKey(accountId));
      if (cached) return cached;
    }
    const now = new Date();
    // "This month" is the account's financial month (salary on the 10th: since
    // the 10th), as everywhere else in the app (ABA-792); the calendar month
    // when the account has no anchor or there is no account.
    const anchorDay = accountId
      ? ((await this.prisma.account.findUnique({ where: { id: accountId }, select: { monthAnchorDay: true } }))
          ?.monthAnchorDay ?? null)
      : null;
    const startOfMonth = financialMonth(now, anchorDay).start;
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const monthStart = anchorDay ? iso(startOfMonth) : undefined;
    const previousMonth = anchorDay ? financialMonth(shiftFinancialMonth(startOfMonth, -1, anchorDay), anchorDay) : null;

    const expenseWhere = accountId
      ? { accountId, date: { gte: startOfMonth }, isDeleted: false }
      : { userId, date: { gte: startOfMonth }, isDeleted: false };

    const expenses = await this.prisma.expense.findMany({
      where: expenseWhere,
      select: {
        ...EXPENSE_NO_BLOB,
        category: true,
        categorySplits: { where: { isDeleted: false }, include: { category: true } },
        items: { where: { isDeleted: false } },
      },
      orderBy: { date: 'desc' },
      take: 50,
    });

    const budgetWhere = accountId
      ? { accountId, isActive: true, isDeleted: false }
      : { userId, isActive: true, isDeleted: false };
    const budgets = await this.prisma.budget.findMany({
      where: budgetWhere,
      include: { categoryAllocations: { where: { isDeleted: false }, select: { id: true } } },
    });

    const totalSpent = expenses.reduce((sum: number, e: ExpenseWithCategory) => sum + Number(e.amount), 0);
    // Sum ALL active monthly budgets. A budget's `amount` is its total whether or not it
    // is split into per-category allocations, so category budgets (e.g. a "Life" budget
    // with 8 allocations) must be counted too — excluding them made the context report
    // "Monthly budget: Not set" for users who only have category-allocated budgets, and
    // the model then wrongly told them they had no budget.
    const monthlyBudget = budgets
      .filter((b: BudgetRecord) => b.period === 'monthly')
      .reduce((sum: number, b: BudgetRecord) => sum + Number(b.amount), 0);

    const categoryTotals = new Map<string, number>();
    for (const expense of expenses as any[]) {
      if (expense.categorySplits && expense.categorySplits.length > 0) {
        for (const split of expense.categorySplits) {
          const catName = split.category?.name || 'Uncategorized';
          categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + Number(split.amount));
        }
      } else {
        const categoryName = expense.category?.name || 'Uncategorized';
        categoryTotals.set(categoryName, (categoryTotals.get(categoryName) || 0) + Number(expense.amount));
      }
    }

    const topCategories = Array.from(categoryTotals.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const recentExpenses = expenses.slice(0, 5).map((e: any) => {
      const category = e.categorySplits?.length > 0
        ? e.categorySplits.map((s: any) => s.category?.name).filter(Boolean).join(', ')
        : e.category?.name;
      const items = e.items?.map((i: any) => ({
        description: i.description,
        totalPrice: Number(i.totalPrice),
      }));
      return {
        description: e.description || 'Expense',
        amount: Number(e.amount),
        category,
        items: items?.length > 0 ? items : undefined,
      };
    });

    const itemMap = new Map<string, { totalSpent: number; count: number }>();
    for (const expense of expenses as any[]) {
      if (!expense.items) continue;
      for (const item of expense.items) {
        if (!item.description) continue;
        const key = item.description.toLowerCase().trim();
        const existing = itemMap.get(key) || { totalSpent: 0, count: 0 };
        itemMap.set(key, {
          totalSpent: existing.totalSpent + Number(item.totalPrice),
          count: existing.count + Number(item.quantity || 1),
        });
      }
    }
    const topItems = Array.from(itemMap.entries())
      .map(([description, data]) => ({ description, ...data }))
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 10);

    const resolvedAccountId = accountId || (expenses[0] as any)?.accountId;
    let tags: { name: string }[] = [];
    let projects: { name: string; spent: number }[] = [];
    let categoryNames: string[] = [];

    if (resolvedAccountId) {
      const accountTags = await this.prisma.tag.findMany({
        where: { accountId: resolvedAccountId, isDeleted: false },
        orderBy: { usageCount: 'desc' },
        take: 20,
      });
      tags = accountTags.map((t: { name: string }) => ({ name: t.name }));

      const accountProjects = await this.prisma.project.findMany({
        where: { accountId: resolvedAccountId, isDeleted: false, isArchived: false },
        include: {
          projectExpenses: {
            where: { isDeleted: false },
            include: { expense: { select: { amount: true } } },
          },
        },
      });
      projects = accountProjects.map((p: { name: string; projectExpenses: Array<{ expense: { amount: unknown } }> }) => ({
        name: p.name,
        spent: p.projectExpenses.reduce((sum: number, pe: { expense: { amount: unknown } }) => sum + Number(pe.expense.amount), 0),
      }));

      const allCategories = await this.categoriesService.findAll(resolvedAccountId);
      categoryNames = allCategories.map((c: { name: string }) => c.name);
    }

    const goalsWhere = accountId
      ? { accountId, status: 'active' }
      : { userId, status: 'active' };
    const goals = await this.prisma.savingsGoal.findMany({ where: goalsWhere });
    const savingsGoals = goals.map((g: any) => ({
      id: g.id,
      name: g.name,
      targetAmount: Number(g.targetAmount),
      currentAmount: Number(g.currentAmount),
      currencyCode: g.currencyCode,
      deadline: g.deadline.toISOString().split('T')[0],
      status: g.status,
    }));

    let activeDebts: UserContext['activeDebts'] = [];
    if (accountId) {
      const debtSummary = await this.debtsService.getDebtSummary(accountId);
      activeDebts = [
        ...debtSummary.lent
          .filter((d: any) => d.status !== 'paid')
          .map((d: any) => ({ id: d.id, type: 'lent' as const, contactName: d.contactName, remainingAmount: d.remainingAmount, currencyCode: d.currencyCode, status: d.status })),
        ...debtSummary.borrowed
          .filter((d: any) => d.status !== 'paid')
          .map((d: any) => ({ id: d.id, type: 'borrowed' as const, contactName: d.contactName, remainingAmount: d.remainingAmount, currencyCode: d.currencyCode, status: d.status })),
      ];
    }

    // `expenses` covers this month only, so an empty list does not mean a new user.
    // One cheap existence check per type, only when this month is empty.
    let hasAnyTransactions = expenses.length > 0;
    if (!hasAnyTransactions) {
      const owner = accountId ? { accountId } : { userId };
      const [anyExpense, anyIncome] = await Promise.all([
        this.prisma.expense.findFirst({ where: { ...owner, isDeleted: false }, select: { id: true } }),
        this.prisma.income.findFirst({ where: { ...owner, isDeleted: false }, select: { id: true } }),
      ]);
      hasAnyTransactions = !!(anyExpense || anyIncome);
    }

    const context: UserContext = {
      totalSpentThisMonth: totalSpent,
      monthlyBudget,
      ...(monthStart ? { monthStart } : {}),
      ...(previousMonth ? { previousMonthStart: iso(previousMonth.start), previousMonthEnd: iso(previousMonth.end) } : {}),
      topCategories,
      recentExpenses,
      tags,
      projects,
      topItems,
      savingsGoals,
      categoryNames,
      activeDebts,
      hasAnyTransactions,
    };

    if (accountId) {
      await this.cache.set(ucKey(accountId), context, UC_TTL_SEC);
    }

    return context;
  }
}
