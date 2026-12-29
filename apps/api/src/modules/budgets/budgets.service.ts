import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { bumpChatCacheVersion } from '../../common/cache/chat-cache-key';
import { PrismaService } from '../../database/prisma.service';
import { GamificationService } from '../gamification/gamification.service';
import { CacheService } from '../../common/cache/cache.service';
import { computeBudgetPeriod } from './budget-period.util';
import {
  findPeriodOverride,
  periodDateKey,
  resolveAllocationLimit,
  resolvePeriodLimit,
} from '../../common/utils/budget-period-limit';
import { changedFields, cipherColumns } from '../../common/utils/encrypted-payload';
import { loadPendingInstallments } from '../../common/utils/upcoming-obligations';
import { projectBudgetSpend } from '../../common/utils/budget-projection';
import { financialMonth, shiftFinancialMonth } from '../../common/utils/financial-month';
import { buildBudgetSuggestions, SUGGESTION_MONTHS, MIN_MONTHS_WITH_SPEND } from '../../common/utils/budget-suggestions';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { attributeToCategories, attributableAmountForCategories } from '../../common/utils/category-attribution';
import { EXCLUDE_SPLIT_RECEIVABLE, categoryOrSplitFilter } from '../../common/utils/expense-filters';
import { attributeRefund, loadRefundsInRange, netOfRefunds, sumRefunds } from '../../common/utils/refund-netting';
import { expandAllocatedCategoryIds, rollUpAllocationSpend } from '../../common/utils/category-tree';
import { loadExpenseCategoryTree, BudgetTreeCategory } from './budget-category-tree.util';

export { computeBudgetPeriod };

const CATEGORY_ALLOCATIONS_INCLUDE = {
  categoryAllocations: {
    where: { isDeleted: false },
    include: { category: true },
  },
  periodOverrides: { orderBy: { periodStart: 'asc' as const } },
};

@Injectable()
export class BudgetsService {
  private readonly logger = new Logger(BudgetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
    private readonly cacheService: CacheService,
  ) {}

  private invalidateChatCache(accountId: string): void {
    if (!accountId) return;
    void bumpChatCacheVersion(this.cacheService, accountId);
  }

  private async resolveCategoryId(categoryId: string | undefined | null, accountId: string): Promise<string | null> {
    if (!categoryId) return null;
    // UUID v4 pattern — use directly
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(categoryId)) {
      // Verify it exists
      const cat = await this.prisma.category.findFirst({
        where: { id: categoryId, OR: [{ accountId }, { accountId: null }] },
        select: { id: true },
      });
      if (cat) return cat.id;
      // The mobile addresses a category by its local id, which it also sends as
      // `clientId` on create (ABA-564) - without this an allocation from an
      // offline-first client resolved to nothing and was silently dropped,
      // turning a category budget into one that counts everything (ABA-566).
      const byClientId = await this.prisma.category.findFirst({
        where: { accountId, clientId: categoryId },
        select: { id: true },
      });
      return byClientId?.id ?? null;
    }
    // Try exact name match
    const category = await this.prisma.category.findFirst({
      where: {
        name: { equals: categoryId, mode: 'insensitive' },
        OR: [{ accountId }, { accountId: null }],
      },
      select: { id: true },
    });
    return category?.id ?? null;
  }

  private async resolveCategoryAllocations(
    categories: { categoryId: string; amount: number }[],
    accountId: string,
  ): Promise<{ categoryId: string; amount: number }[]> {
    // Dedupe by the RESOLVED id (Sentry 2026-09-16 P2002): the client maps its
    // local allocations through `resolveCategoryName` and can send two entries
    // that both resolve to the same account category — `createMany` then
    // violates @@unique([budgetId, categoryId]). Last entry wins, matching the
    // client's own final-write semantics.
    const byId = new Map<string, number>();
    let unresolved = 0;
    for (const cat of categories) {
      const resolvedId = await this.resolveCategoryId(cat.categoryId, accountId);
      if (resolvedId) {
        byId.set(resolvedId, cat.amount);
      } else {
        unresolved++;
      }
    }
    if (unresolved > 0) {
      this.logger.warn(
        `Skipped ${unresolved} of ${categories.length} budget allocations with an unknown category (account ${accountId})`,
      );
    }
    return [...byId].map(([categoryId, amount]) => ({ categoryId, amount }));
  }

  private findByClientId(accountId: string, clientId: string) {
    return this.prisma.budget.findUnique({
      where: { accountId_clientId: { accountId, clientId } },
      include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
    });
  }

  async create(accountId: string, userId: string, dto: any, opts: { createdByOAuthClientId?: string } = {}) {
    return (await this.createWithStatus(accountId, userId, dto, opts)).budget;
  }

  /**
   * `create`, also reporting whether the row was newly made (a repeat of the same `localId`
   * returns the existing budget: `isNew: false`). The public API needs it so a racing repeat of an
   * `Idempotency-Key` answers 200 instead of 201.
   */
  async createWithStatus(accountId: string, userId: string, dto: any, opts: { createdByOAuthClientId?: string } = {}) {
    // Offline-first idempotency (ABA-316): the mobile client may resend the same
    // create (sync retry, double-tap, lost response) with the same localId. A
    // plain create then violates @@unique([accountId, clientId]) with P2002 and
    // crashed POST /budgets — return the already-created budget instead.
    if (dto.localId) {
      const existing = await this.findByClientId(accountId, dto.localId);
      if (existing) return { budget: existing, isNew: false };
    }

    try {
      const budget = await this.prisma.$transaction(async (tx) => {
        // Resolve category allocations before creating
        const resolvedAllocations = dto.categories && dto.categories.length > 0
          ? await this.resolveCategoryAllocations(dto.categories, accountId)
          : [];

        const budget = await tx.budget.create({
          data: {
            accountId,
            userId,
            clientId: dto.localId,
            name: dto.name,
            amount: dto.amount,
            currencyCode: dto.currencyCode,
            period: dto.period,
            startDate: new Date(dto.startDate),
            endDate: dto.endDate ? new Date(dto.endDate) : null,
            alertThreshold: dto.alertThreshold ?? 80,
            encryptedPayload: dto.encryptedPayload,
            encryptionKeyVersion: dto.encryptionKeyVersion,
            ...(opts.createdByOAuthClientId && { createdByOAuthClientId: opts.createdByOAuthClientId }),
          },
        });

        // Create category allocations if provided
        if (resolvedAllocations.length > 0) {
          await tx.budgetCategory.createMany({
            data: resolvedAllocations.map((cat) => ({
              budgetId: budget.id,
              categoryId: cat.categoryId,
              amount: cat.amount,
            })),
          });
        }

        const result = await tx.budget.findUnique({
          where: { id: budget.id },
          include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
        });

        // Fire-and-forget gamification check
        this.gamificationService
          .checkAchievements(accountId, userId)
          .catch(logFireAndForget(this.logger, 'BudgetsService.checkAchievements'));

        this.invalidateChatCache(accountId);

        return result;
      });
      return { budget, isNew: true };
    } catch (e: any) {
      // A concurrent duplicate submit committed the row between the pre-check and
      // the insert. Postgres poisons the transaction on the constraint violation
      // (ABA-313), so it has rolled back — re-fetch OUTSIDE it and return the row.
      if (e?.code === 'P2002' && dto.localId) {
        const existing = await this.findByClientId(accountId, dto.localId);
        if (existing) return { budget: existing, isNew: false };
      }
      throw e;
    }
  }

  async findAll(accountId: string, filters: any = {}) {
    const where: any = { accountId, isDeleted: false };

    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    return this.prisma.budget.findMany({
      where,
      include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(accountId: string, id: string) {
    // `id` may be the server PK or the mobile's local clientId (offline-first).
    const budget = await this.prisma.budget.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id }, { clientId: id }] },
      include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
    });

    if (!budget) {
      throw new NotFoundException('Budget not found');
    }

    return budget;
  }

  async update(accountId: string, id: string, dto: any) {
    const budget = await this.findOne(accountId, id);

    return this.prisma.$transaction(async (tx) => {
      const {
        categories,
        categoryId: _ignoredLegacy,
        encryptedPayload: _payload,
        encryptionKeyVersion: _keyVersion,
        ...budgetFields
      } = dto;

      await tx.budget.update({
        where: { id: budget.id },
        data: {
          ...budgetFields,
          ...cipherColumns(budget, dto, changedFields(budget, dto, ['name', 'amount'])),
          // Both date fields arrive as ISO strings from the UpdateBudgetDto —
          // Prisma rejects a raw string for a DateTime column
          // (PrismaClientValidationError, Sentry 2026-09-16). endDate used to
          // be converted here but startDate passed through the spread as-is
          // and crashed every PATCH that touched it.
          startDate: dto.startDate ? new Date(dto.startDate) : undefined,
          endDate: dto.endDate ? new Date(dto.endDate) : undefined,
          syncVersion: { increment: 1 },
        },
      });

      // A period limit is a number in the budget's currency.
      if (dto.currencyCode && dto.currencyCode !== budget.currencyCode) {
        await tx.budgetPeriodOverride.deleteMany({ where: { budgetId: budget.id } });
      }

      // Replace category allocations if provided
      if (categories !== undefined) {
        // Hard-delete existing allocations (unique constraint requires actual removal)
        await tx.budgetCategory.deleteMany({
          where: { budgetId: budget.id },
        });

        if (categories.length > 0) {
          const resolvedAllocations = await this.resolveCategoryAllocations(categories, accountId);
          if (resolvedAllocations.length > 0) {
            await tx.budgetCategory.createMany({
              data: resolvedAllocations.map((cat) => ({
                budgetId: budget.id,
                categoryId: cat.categoryId,
                amount: cat.amount,
              })),
            });
          }
        }
      }

      return tx.budget.findUnique({
        where: { id: budget.id },
        include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
      });
    }).then((updated) => {
      this.invalidateChatCache(accountId);
      return updated;
    });
  }

  async remove(accountId: string, id: string) {
    const budget = await this.findOne(accountId, id);

    await this.prisma.budget.update({
      where: { id: budget.id },
      data: {
        isDeleted: true,
        syncVersion: { increment: 1 },
      },
    });

    this.invalidateChatCache(accountId);

    return { success: true };
  }

  /** Creates or replaces the limit of the current or next window. */
  async setPeriodLimit(
    accountId: string,
    id: string,
    periodStart: string,
    dto: { amount: number; note?: string },
    anchorDay: number | null = null,
    now: Date = new Date(),
  ) {
    const budget = await this.findOne(accountId, id);
    if (budget.period === 'custom') {
      throw new BadRequestException('A custom budget has one period: change its amount instead');
    }
    if (!editablePeriodStarts(budget, anchorDay, now).has(periodStart)) {
      throw new BadRequestException('periodStart must be the first day of the current or the next period');
    }

    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    const tier = account?.encryptionTier ?? 0;
    // A readable amount or note must not sit beside an encrypted one (ABA-1064).
    if (tier >= 2) {
      throw new BadRequestException('Not available for an account with encrypted amounts');
    }
    const note = dto.note?.trim() || null;
    if (note && tier >= 1) {
      throw new BadRequestException('A note is not available for an encrypted account');
    }

    const day = new Date(`${periodStart}T00:00:00.000Z`);
    const data = { period: budget.period, amount: dto.amount, note };
    const write = () =>
      this.prisma.budgetPeriodOverride.upsert({
        where: { budgetId_periodStart: { budgetId: budget.id, periodStart: day } },
        create: { budgetId: budget.id, periodStart: day, ...data },
        update: data,
      });
    try {
      await write();
    } catch (e: any) {
      // Two writers created the same window's row at once (ABA-314).
      if (e?.code !== 'P2002') throw e;
      await write();
    }

    await this.rearmAlerts(budget, day, dto.amount);
    return this.touch(accountId, budget.id);
  }

  async removePeriodLimit(
    accountId: string,
    id: string,
    periodStart: string,
    anchorDay: number | null = null,
  ) {
    const budget = await this.findOne(accountId, id);
    const day = new Date(`${periodStart}T00:00:00.000Z`);
    if (Number.isNaN(day.getTime())) throw new BadRequestException('Invalid periodStart');

    await this.prisma.budgetPeriodOverride.deleteMany({
      where: { budgetId: budget.id, periodStart: day },
    });
    // Alerts are recorded under the window's first day, which the row's day is not once the
    // financial month has moved.
    const [year, month, date] = periodStart.split('-').map(Number);
    const window = computeBudgetPeriod(budget, new Date(year, month - 1, date, 12), anchorDay);
    const left = (budget.periodOverrides ?? []).filter(
      (o: any) => o.periodStart.toISOString().slice(0, 10) !== periodStart,
    );
    await this.rearmAlerts(
      budget,
      new Date(`${periodDateKey(window.periodStart)}T00:00:00.000Z`),
      resolvePeriodLimit({ ...budget, periodOverrides: left }, window.periodStart, window.periodEnd),
    );
    return this.touch(accountId, budget.id);
  }

  /**
   * A threshold already recorded for this window that the recorded spend no longer reaches
   * under the new limit may fire again. The ones still reached stay, so nothing repeats.
   */
  private async rearmAlerts(budget: any, periodStart: Date, limit: number): Promise<void> {
    const allocations = budget.categoryAllocations ?? [];
    const alerts = await this.prisma.budgetAlert.findMany({
      where: { budgetId: budget.id, periodStart },
    });
    const stale = alerts.filter((alert) => {
      const against = alert.categoryId
        ? resolveAllocationLimit(
            allocations.find((a: any) => a.categoryId === alert.categoryId)?.amount,
            allocations.length,
            budget.amount,
            limit,
          )
        : limit;
      return Number(alert.currentSpent) * 100 < against * alert.thresholdPercentage;
    });
    if (stale.length > 0) {
      await this.prisma.budgetAlert.deleteMany({ where: { id: { in: stale.map((a) => a.id) } } });
    }
  }

  /** Marks the budget changed so clients pull its overrides again, and returns it. */
  private async touch(accountId: string, budgetId: string) {
    const updated = await this.prisma.budget.update({
      where: { id: budgetId },
      data: { syncVersion: { increment: 1 } },
      include: { ...CATEGORY_ALLOCATIONS_INCLUDE },
    });
    this.invalidateChatCache(accountId);
    return updated;
  }

  /**
   * Proposed monthly limits from the last three COMPLETE financial months (read-only, no LLM).
   * Contract: docs/contracts/budget-suggestions.md.
   */
  async getSuggestions(
    accountId: string,
    currencyCode: string,
    anchorDay: number | null = null,
    now: Date = new Date(),
  ) {
    const totals = new Map<string, number[]>();
    const monthHasSpend: boolean[] = [];

    for (let i = 0; i < SUGGESTION_MONTHS; i++) {
      const { start, end } = financialMonth(shiftFinancialMonth(now, -(i + 1), anchorDay), anchorDay);
      const rows = await this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          isPlanned: false,
          ...EXCLUDE_SPLIT_RECEIVABLE,
          currencyCode,
          date: { gte: start, lte: end },
        },
        select: {
          amount: true,
          categoryId: true,
          categorySplits: { where: { isDeleted: false }, select: { categoryId: true, amount: true } },
        },
      });
      monthHasSpend.push(rows.length > 0);
      for (const row of rows) {
        for (const part of attributeToCategories(row)) {
          if (!part.categoryId) continue;
          let arr = totals.get(part.categoryId);
          if (!arr) {
            arr = new Array(SUGGESTION_MONTHS).fill(0);
            totals.set(part.categoryId, arr);
          }
          arr[i] += part.amount;
        }
      }
    }

    const monthsWithData = monthHasSpend.filter(Boolean).length;
    if (monthsWithData < MIN_MONTHS_WITH_SPEND) {
      return { eligible: false, currencyCode, monthsWithData, suggestions: [] };
    }

    const candidates = buildBudgetSuggestions(totals);
    if (candidates.length === 0) {
      return { eligible: true, currencyCode, monthsWithData, suggestions: [] };
    }

    const [categories, budgets] = await Promise.all([
      this.prisma.category.findMany({
        where: { id: { in: candidates.map((c) => c.categoryId) }, isDeleted: false },
        select: { id: true, name: true },
      }),
      this.prisma.budget.findMany({
        where: { accountId, isDeleted: false, period: 'monthly', currencyCode },
        include: CATEGORY_ALLOCATIONS_INCLUDE,
      }),
    ]);
    const names = new Map(categories.map((c) => [c.id, c.name]));
    const budgeted = new Set<string>();
    for (const b of budgets as any[]) {
      for (const a of b.categoryAllocations || []) budgeted.add(a.categoryId);
    }

    const suggestions = candidates
      .filter((c) => names.has(c.categoryId))
      .map((c) => ({
        categoryId: c.categoryId,
        categoryName: names.get(c.categoryId) as string,
        amount: c.amount,
        monthsWithSpend: c.monthsWithSpend,
        alreadyBudgeted: budgeted.has(c.categoryId),
      }));

    return { eligible: true, currencyCode, monthsWithData, suggestions };
  }

  async getHistory(accountId: string, id: string, periods: number = 6, anchorDay: number | null = null, now: Date = new Date()) {
    const budget = await this.findOne(accountId, id);
    if (budget.period === 'custom') return [];

    const periodsCount = Math.min(Math.max(1, periods), 12);

    const allocations = (budget as any).categoryAllocations || [];
    const hasMultiCategory = allocations.length > 0;
    const categoryIds = hasMultiCategory
      ? allocations.map((a: any) => a.categoryId)
      : null;

    const results: {
      periodStart: string;
      periodEnd: string;
      limit: number;
      baseLimit: number;
      isAdjusted: boolean;
      note: string | null;
      actual: number;
      isOverBudget: boolean;
    }[] = [];

    const tree = categoryIds ? await this.loadCategoryTree(accountId) : [];

    for (let i = 0; i < periodsCount; i++) {
      // Step back i periods. Never use setMonth() here: on the 31st it rolls
      // forward into the next month and silently repeats a period.
      let ref: Date;
      switch (budget.period) {
        case 'daily':
          ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
          break;
        case 'weekly':
          ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * 7, 12);
          break;
        case 'yearly':
          ref = new Date(now.getFullYear() - i, now.getMonth(), 1, 12);
          break;
        case 'monthly':
        default:
          ref = shiftFinancialMonth(now, -i, anchorDay);
          break;
      }

      const { periodStart, periodEnd } = computeBudgetPeriod(budget, ref, anchorDay);

      const whereExpenses: any = {
        accountId,
        isDeleted: false,
        // Same two exclusions as getProgress — a history chart that counts a
        // different set of rows than the progress bar above it is worse than
        // no chart.
        isPlanned: false,
        ...EXCLUDE_SPLIT_RECEIVABLE,
        currencyCode: budget.currencyCode,
        date: { gte: periodStart, lte: periodEnd },
      };

      let actual: number;

      // Branch on `categoryIds` itself rather than on a derived set:
      // `strictNullChecks` is on and TypeScript cannot correlate a derived
      // variable's null-ness with its source's, so narrowing here is what
      // lets `categoryIds` be passed on below without a non-null assertion.
      if (!categoryIds) {
        const spent = await this.prisma.expense.aggregate({
          where: whereExpenses,
          _sum: { amount: true },
        });
        actual = Number(spent._sum?.amount || 0);
      } else {
        // Current tree for every period: a child's money counts under its
        // parent allocation even in a period before the child existed.
        const categorySet = expandAllocatedCategoryIds(categoryIds, tree);

        Object.assign(whereExpenses, categoryOrSplitFilter([...categorySet]));

        const rows = await this.prisma.expense.findMany({
          where: whereExpenses,
          select: {
            amount: true,
            categoryId: true,
            categorySplits: {
              where: { isDeleted: false },
              select: { categoryId: true, amount: true },
            },
          },
        });

        // getHistory needs only a total per period, never the per-category
        // breakdown getProgress needs — the shared helper is the exact body
        // this loop used to write out by hand.
        actual = rows.reduce(
          (sum, row) => sum + attributableAmountForCategories(row, categorySet),
          0,
        );
      }

      // Refunds dated in this period net the spend (same rule as getProgress).
      const refunds = await loadRefundsInRange(
        this.prisma as any,
        accountId,
        { gte: periodStart, lte: periodEnd },
        budget.currencyCode,
      );
      actual = netOfRefunds(
        actual,
        sumRefunds(refunds, categoryIds ? expandAllocatedCategoryIds(categoryIds, tree) : undefined),
      );

      const override = findPeriodOverride(budget as any, periodStart, periodEnd);
      const limit = resolvePeriodLimit(budget as any, periodStart, periodEnd);

      results.push({
        periodStart: periodStart.toISOString(),
        periodEnd: periodEnd.toISOString(),
        limit,
        baseLimit: Number(budget.amount),
        isAdjusted: !!override,
        note: (override as { note?: string | null } | undefined)?.note ?? null,
        actual,
        isOverBudget: actual > limit,
      });
    }

    // Return in chronological order (oldest first)
    return results.reverse();
  }

  private async loadCategoryTree(accountId: string): Promise<BudgetTreeCategory[]> {
    return loadExpenseCategoryTree(this.prisma, accountId);
  }

  /**
   * Resolves an account's financial-month anchor day straight from the DB, for
   * callers that have an accountId but no HTTP request in scope (e.g. the AI
   * chat tool dispatcher) and so cannot read req.monthAnchorDay.
   */
  async getAccountAnchorDay(accountId: string): Promise<number | null> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { monthAnchorDay: true },
    });
    return account?.monthAnchorDay ?? null;
  }

  /**
   * Unpaid instalment and advance payments that will land in this budget by the end of the period. In
   * the running period an overdue one counts too: it is still to be paid. Mirrored in the app's
   * `scheduledForBudget`.
   */
  private async scheduledPayments(
    accountId: string,
    currencyCode: string,
    periodStart: Date,
    periodEnd: Date,
    categories: ReadonlySet<string> | null,
  ): Promise<number> {
    const today = new Date();
    if (periodEnd < today) return 0;
    const rows = await loadPendingInstallments(
      this.prisma, accountId, periodEnd, periodStart > today ? periodStart : undefined,
    );
    const cents = rows
      .filter((r) => r.plan.currencyCode === currencyCode)
      .filter((r) => !categories || (r.plan.categoryId !== null && categories.has(r.plan.categoryId)))
      .reduce((sum, r) => sum + Math.round(Number(r.amount) * 100), 0);
    return cents / 100;
  }

  async getProgress(accountId: string, id: string, anchorDay: number | null = null, now: Date = new Date()) {
    const budget = await this.findOne(accountId, id);

    // Calculate spent amount for this budget period
    const { periodStart, periodEnd } = computeBudgetPeriod(budget, now, anchorDay);

    // Determine which categories this budget covers
    const allocations = budget.categoryAllocations || [];
    const hasMultiCategory = allocations.length > 0;
    const categoryIds = hasMultiCategory
      ? allocations.map((a: any) => a.categoryId)
      : null;

    const whereExpenses: any = {
      accountId,
      isDeleted: false,
      // A planned expense from an approved purchase request has not happened,
      // and a receipt-split receivable is not spend. The alert cron and the
      // mobile store already exclude both; this method did not, so the server
      // and the phone disagreed for anyone who splits bills.
      isPlanned: false,
      ...EXCLUDE_SPLIT_RECEIVABLE,
      currencyCode: budget.currencyCode,
      date: {
        gte: periodStart,
        lte: periodEnd,
      },
    };

    // A budget with no allocations covers everything, and the live splits of an
    // expense sum to its amount, so attribution would return the identical
    // number — keep the cheap aggregate. Only category-scoped budgets need the
    // rows, because an expense whose OWN category is outside the budget can
    // still hold a split into it.
    let spentAmount: number;
    let dailyTotals: number[];
    let spendingMap: Map<string, number> | null = null;
    let tree: BudgetTreeCategory[] = [];

    // Branch on `categoryIds` itself rather than on a derived set:
    // `strictNullChecks` is on and TypeScript cannot correlate a derived
    // variable's null-ness with its source's, so narrowing here is what
    // lets `categoryIds` be passed on below without a non-null assertion.
    if (!categoryIds) {
      const spent = await this.prisma.expense.aggregate({
        where: whereExpenses,
        _sum: { amount: true },
      });
      spentAmount = Number(spent._sum?.amount || 0);

      // One row per day that had spending. Needed because the projection's rate
      // must be able to drop the largest DAY, which a single SUM cannot express.
      const dailyGroups = await this.prisma.expense.groupBy({
        by: ['date'],
        where: whereExpenses,
        _sum: { amount: true },
      });
      dailyTotals = dailyGroups.map((g) => Number(g._sum?.amount || 0));
    } else {
      tree = await this.loadCategoryTree(accountId);
      // Allocated ids plus their live children: an expense filed under a child
      // counts against the parent allocation. Each attributed part is still
      // summed once below, so a child allocated on its own is not doubled.
      const categorySet = expandAllocatedCategoryIds(categoryIds, tree);

      Object.assign(whereExpenses, categoryOrSplitFilter([...categorySet]));

      const rows = await this.prisma.expense.findMany({
        where: whereExpenses,
        select: {
          amount: true,
          date: true,
          categoryId: true,
          categorySplits: {
            where: { isDeleted: false },
            select: { categoryId: true, amount: true },
          },
        },
      });

      spendingMap = new Map<string, number>();
      const perDay = new Map<string, number>();
      spentAmount = 0;

      for (const row of rows) {
        let rowTotal = 0;
        for (const part of attributeToCategories(row)) {
          if (!part.categoryId || !categorySet.has(part.categoryId)) continue;
          rowTotal += part.amount;
          spendingMap.set(part.categoryId, (spendingMap.get(part.categoryId) ?? 0) + part.amount);
        }
        if (rowTotal === 0) continue;
        spentAmount += rowTotal;
        // `date` is @db.Date, so Prisma hands back midnight UTC and this key is
        // stable. Grouping the ATTRIBUTED money, not the row amount: a rate
        // built on money the budget does not own is wrong in exactly the cases
        // this fixes.
        const dayKey = row.date.toISOString().slice(0, 10);
        perDay.set(dayKey, (perDay.get(dayKey) ?? 0) + rowTotal);
      }

      dailyTotals = [...perDay.values()];
    }

    // Refunds dated in this period reduce spend in the original's category.
    // dailyTotals stays gross on purpose: the projection's rate is about when
    // money left, and a refund has no day-of-spend to subtract from.
    const refunds = await loadRefundsInRange(
      this.prisma as any,
      accountId,
      { gte: periodStart, lte: periodEnd },
      budget.currencyCode,
    );
    if (refunds.length > 0) {
      const scope = categoryIds ? expandAllocatedCategoryIds(categoryIds, tree) : undefined;
      spentAmount = netOfRefunds(spentAmount, sumRefunds(refunds, scope));
      if (spendingMap && scope) {
        for (const refund of refunds) {
          for (const part of attributeRefund(refund)) {
            if (part.categoryId && scope.has(part.categoryId) && spendingMap.has(part.categoryId)) {
              spendingMap.set(part.categoryId, Math.max(0, (spendingMap.get(part.categoryId) ?? 0) - part.amount));
            }
          }
        }
      }
    }

    const periodOverride = findPeriodOverride(budget as any, periodStart, periodEnd);
    const budgetAmount = resolvePeriodLimit(budget as any, periodStart, periodEnd);
    const remaining = Math.max(0, budgetAmount - spentAmount);
    // Precomputed so AI consumers don't have to do (spent − amount) themselves
    // — LLMs hallucinate arithmetic on similar-looking PLN/UAH amounts.
    const overBy = Math.max(0, spentAmount - budgetAmount);
    const percentageUsed = budgetAmount > 0 ? (spentAmount / budgetAmount) * 100 : 0;
    const isOverBudget = spentAmount > budgetAmount;

    // Calculate prediction fields
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysElapsed = Math.max(1, Math.ceil((now.getTime() - periodStart.getTime()) / msPerDay));
    const totalDaysInPeriod = Math.max(1, Math.ceil((periodEnd.getTime() - periodStart.getTime()) / msPerDay));
    const daysRemaining = Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / msPerDay));

    const estimate = projectBudgetSpend({
      spent: spentAmount,
      dailyTotals,
      daysElapsed,
      totalDays: totalDaysInPeriod,
    });

    // `spentAmount` when the projection declines to answer (too little of the
    // period elapsed). Deliberately NOT a nullable DTO field: `projectedTotal`
    // is read by eight surfaces, all of which gate their sentence on
    // `projectedTotal > budget.amount`, so the money already spent is both the
    // honest floor and the value that makes every one of them fall silent
    // without a type change. See `projectBudgetSpend`.
    const scheduledPayments = await this.scheduledPayments(
      accountId, budget.currencyCode, periodStart, periodEnd,
      categoryIds ? expandAllocatedCategoryIds(categoryIds, tree) : null,
    );
    const projectedTotal = (estimate.projectedTotal ?? spentAmount) + scheduledPayments;
    const dailyBurnRate = estimate.dailyRate ?? 0;

    // Estimate when budget will run out
    let estimatedExhaustionDate: string | undefined;
    // Money already promised to a plan is not left for everyday spending.
    const free = remaining - scheduledPayments;
    if (dailyBurnRate > 0 && free > 0) {
      const daysUntilExhaustion = free / dailyBurnRate;
      const exhaustionDate = new Date(now.getTime() + daysUntilExhaustion * msPerDay);
      if (exhaustionDate <= periodEnd) {
        estimatedExhaustionDate = exhaustionDate.toISOString();
      }
    }

    let categoryBreakdown: any[] | undefined;
    if (hasMultiCategory) {
      // `spendingMap` is always populated when `hasMultiCategory` — both are
      // driven by the same `allocations.length > 0`.
      const spending = spendingMap ?? new Map<string, number>();

      const rollUp = rollUpAllocationSpend(
        spending,
        allocations.map((a: any) => a.categoryId),
        tree,
      );
      const treeById = new Map(tree.map((c) => [c.id, c]));

      categoryBreakdown = allocations.map((alloc: any) => {
        const line = rollUp.get(alloc.categoryId);
        const catSpent = line?.spent ?? 0;
        const catAllocated = resolveAllocationLimit(
          alloc.amount,
          allocations.length,
          budget.amount,
          budgetAmount,
        );
        return {
          categoryId: alloc.categoryId,
          categoryName: alloc.category?.name || 'Unknown',
          categoryColor: alloc.category?.color,
          allocated: catAllocated,
          spent: catSpent,
          remaining: Math.max(0, catAllocated - catSpent),
          percentageUsed: catAllocated > 0 ? (catSpent / catAllocated) * 100 : 0,
          isOverBudget: catSpent > catAllocated,
          ownSpent: line?.ownSpent ?? 0,
          subcategories: (line?.children ?? []).map((c) => ({
            categoryId: c.categoryId,
            categoryName: treeById.get(c.categoryId)?.name ?? 'Unknown',
            categoryColor: treeById.get(c.categoryId)?.color ?? undefined,
            spent: c.spent,
          })),
        };
      });
    }

    return {
      budget,
      // The period `spent` was measured over (financial-month anchor applied). Additive: the
      // public API reports it as `progress.period_start/period_end`.
      periodStart,
      periodEnd,
      limit: budgetAmount,
      periodOverride,
      spent: spentAmount,
      remaining,
      overBy,
      percentageUsed,
      isOverBudget,
      daysRemaining,
      projectedTotal,
      scheduledPayments,
      dailyBurnRate,
      estimatedExhaustionDate,
      categoryBreakdown,
    };
  }
}

/**
 * Window starts a limit may be set for: the current and the next one. A day either side of
 * `now`, because the caller's calendar can be a day ahead of or behind the server's.
 */
function editablePeriodStarts(
  budget: { period: string; startDate: Date; endDate: Date | null },
  anchorDay: number | null,
  now: Date,
): Set<string> {
  const starts = new Set<string>();
  for (const shift of [-1, 0, 1]) {
    const ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift, 12);
    const current = computeBudgetPeriod(budget, ref, anchorDay);
    const end = current.periodEnd;
    const next = computeBudgetPeriod(
      budget,
      new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1, 12),
      anchorDay,
    );
    starts.add(periodDateKey(current.periodStart));
    starts.add(periodDateKey(next.periodStart));
  }
  return starts;
}
