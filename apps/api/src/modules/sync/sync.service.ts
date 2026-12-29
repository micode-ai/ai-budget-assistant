import { currentActorId, visibleExpenseWhere } from '../../common/privacy/privacy-context';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ExpensesService } from '../expenses/expenses.service';
import { IncomesService } from '../incomes/incomes.service';
import { CommunityPriceService } from '../community-prices/community-price.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult, ExpenseRecord, BudgetRecord, CategoryRecord } from './sync-types';
import { SYNC_ENTITY_HANDLERS } from './handlers';
import { readSyncChange } from './sync-change.util';
import { touchExpenses } from '../expenses/expense-touch.util';
import { touchIncomes } from '../incomes/income-touch.util';
import { applyChildCategoryRules } from '../children/child-category-rules.util';
import { applyVehicleCategoryRules } from '../vehicles/vehicle-cost-rules.util';
import { applyPetCategoryRules } from '../pets/pet-cost-rules.util';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';

export type { SyncResult, ExpenseRecord, BudgetRecord, CategoryRecord } from './sync-types';

type RelationChange = Extract<
  SyncChange,
  { entityType: 'expense_tag' | 'income_tag' | 'project_expense' | 'project_income' | 'expense_category_split' }
>;

/**
 * Orchestrates offline-sync push/pull. Per-entity logic (encryption
 * handling, syncVersion conflict resolution, clientId resolution) lives in
 * modules/sync/handlers/ — one file per entityType, looked up via the
 * SYNC_ENTITY_HANDLERS registry — so this class stays the thin dispatcher +
 * relation-junction handler + pull-side snapshot builder.
 */
const SYNC_PUSH_CONCURRENCY = 3;

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly expensesService: ExpensesService,
    private readonly incomesService: IncomesService,
    @Optional() private readonly communityPrices?: CommunityPriceService,
    @Optional() private readonly anomalyService?: AnomalyService,
  ) {}

  private get handlerContext(): SyncHandlerContext {
    return {
      prisma: this.prisma,
      expensesService: this.expensesService,
      incomesService: this.incomesService,
      communityPrices: this.communityPrices,
      logger: this.logger,
    };
  }

  async pushChanges(accountId: string, userId: string, rawChanges: SyncChange[]): Promise<SyncResult[]> {
    const items = rawChanges.map(readSyncChange);
    const changes = items.flatMap((item) => ('change' in item ? [item.change] : []));
    // Each expense change runs in its own interactive $transaction that holds a pooled connection
    // (prod `connection_limit=10`). A batch of 10 under Promise.all let ONE device flushing an offline
    // queue take the whole pool and starve every other request, so keep it well below the limit.
    const BATCH_SIZE = SYNC_PUSH_CONCURRENCY;
    const results: SyncResult[] = [];

    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      const batch = items.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map((item): Promise<SyncResult> => {
          if (!('change' in item)) return Promise.resolve({ ...item, status: 'error' });
          const { change } = item;
          return this.processChange(accountId, userId, change).catch((error) => ({
            entityId: change.entityId,
            status: 'error' as const,
            error: error instanceof Error ? error.message : 'Unknown error',
          }));
        }),
      );
      results.push(...batchResults);
    }

    // The app syncs a scanned receipt's splits as separate changes after the
    // expense, so the anomaly check fired by the expense create saw no splits
    // and a spike in a split-only category went unnoticed (ABA-400 §3). Re-run
    // just the spike check for the expenses that gained splits in this push.
    const splitExpenseIds = new Set<string>();
    items.forEach((item, i) => {
      if (!('change' in item)) return;
      const { change } = item;
      if (change.entityType === 'expense_category_split' && change.operation !== 'delete' && results[i]?.status === 'success') {
        splitExpenseIds.add(change.payload.expenseId);
      }
    });
    if (this.anomalyService && splitExpenseIds.size > 0) {
      void this.anomalyService
        .checkCategorySpikes(accountId, userId, Array.from(splitExpenseIds))
        .catch(logFireAndForget(this.logger, 'SyncService.checkCategorySpikes'));
    }

    // Expenses pushed from a device fall under a child's category rule too (ABA-802).
    if (changes.some((c) => c.entityType === 'expense')) {
      void applyChildCategoryRules(this.prisma, accountId).catch(
        logFireAndForget(this.logger, 'SyncService.applyChildCategoryRules'),
      );
      void applyVehicleCategoryRules(this.prisma, accountId).catch(
        logFireAndForget(this.logger, 'SyncService.applyVehicleCategoryRules'),
      );
      void applyPetCategoryRules(this.prisma, accountId).catch(
        logFireAndForget(this.logger, 'SyncService.applyPetCategoryRules'),
      );
    }

    // Update user's last sync timestamp
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastSyncAt: new Date() },
    });

    return results;
  }

  private async processChange(accountId: string, userId: string, change: SyncChange): Promise<SyncResult> {
    switch (change.entityType) {
      case 'expense_tag':
      case 'income_tag':
      case 'project_expense':
      case 'project_income':
      case 'expense_category_split':
        return this.processRelationChange(accountId, change);
      default: {
        const handler = Object.prototype.hasOwnProperty.call(SYNC_ENTITY_HANDLERS, change.entityType)
          ? SYNC_ENTITY_HANDLERS[change.entityType]
          : undefined;
        if (!handler) {
          return {
            entityId: change.entityId,
            status: 'error',
            error: `Unknown entity type: ${(change as SyncChange).entityType}`,
          };
        }
        return handler(this.handlerContext, accountId, userId, change);
      }
    }
  }

  private async processRelationChange(accountId: string, change: RelationChange): Promise<SyncResult> {
    try {
      if (change.entityType === 'expense_tag') {
        const { payload } = change;
        if (change.operation === 'delete') {
          await this.prisma.expenseTag.updateMany({ where: { id: change.entityId, expense: { accountId } }, data: { isDeleted: true } });
          await touchExpenses(this.prisma, accountId, { expenseTags: { some: { id: change.entityId } } });
        } else {
          if (!(await this.ownsAll(accountId, { expenseId: payload.expenseId, tagId: payload.tagId }))) return notFound(change.entityId);
          await this.prisma.expenseTag.upsert({
            where: { expenseId_tagId: { expenseId: payload.expenseId, tagId: payload.tagId } },
            create: { expenseId: payload.expenseId, tagId: payload.tagId },
            update: { isDeleted: false },
          });
          await touchExpenses(this.prisma, accountId, { id: payload.expenseId });
        }
      } else if (change.entityType === 'income_tag') {
        const { payload } = change;
        if (change.operation === 'delete') {
          await this.prisma.incomeTag.updateMany({ where: { id: change.entityId, income: { accountId } }, data: { isDeleted: true } });
          await touchIncomes(this.prisma, accountId, { incomeTags: { some: { id: change.entityId } } });
        } else {
          if (!(await this.ownsAll(accountId, { incomeId: payload.incomeId, tagId: payload.tagId }))) return notFound(change.entityId);
          await this.prisma.incomeTag.upsert({
            where: { incomeId_tagId: { incomeId: payload.incomeId, tagId: payload.tagId } },
            create: { incomeId: payload.incomeId, tagId: payload.tagId },
            update: { isDeleted: false },
          });
          await touchIncomes(this.prisma, accountId, { id: payload.incomeId });
        }
      } else if (change.entityType === 'project_expense') {
        const { payload } = change;
        if (change.operation === 'delete') {
          await this.prisma.projectExpense.updateMany({ where: { id: change.entityId, expense: { accountId } }, data: { isDeleted: true } });
          await touchExpenses(this.prisma, accountId, { projectExpenses: { some: { id: change.entityId } } });
        } else {
          if (!(await this.ownsAll(accountId, { expenseId: payload.expenseId, projectId: payload.projectId }))) return notFound(change.entityId);
          await this.prisma.projectExpense.upsert({
            where: { projectId_expenseId: { projectId: payload.projectId, expenseId: payload.expenseId } },
            create: { projectId: payload.projectId, expenseId: payload.expenseId },
            update: { isDeleted: false },
          });
          await touchExpenses(this.prisma, accountId, { id: payload.expenseId });
        }
      } else if (change.entityType === 'project_income') {
        const { payload } = change;
        if (change.operation === 'delete') {
          await this.prisma.projectIncome.updateMany({ where: { id: change.entityId, income: { accountId } }, data: { isDeleted: true } });
          await touchIncomes(this.prisma, accountId, { projectIncomes: { some: { id: change.entityId } } });
        } else {
          if (!(await this.ownsAll(accountId, { incomeId: payload.incomeId, projectId: payload.projectId }))) return notFound(change.entityId);
          await this.prisma.projectIncome.upsert({
            where: { projectId_incomeId: { projectId: payload.projectId, incomeId: payload.incomeId } },
            create: { projectId: payload.projectId, incomeId: payload.incomeId },
            update: { isDeleted: false },
          });
          await touchIncomes(this.prisma, accountId, { id: payload.incomeId });
        }
      } else if (change.entityType === 'expense_category_split') {
        const { payload } = change;
        if (change.operation === 'delete') {
          await this.prisma.expenseCategorySplit.updateMany({ where: { id: change.entityId, expense: { accountId } }, data: { isDeleted: true } });
          await touchExpenses(this.prisma, accountId, { categorySplits: { some: { id: change.entityId } } });
        } else {
          if (!(await this.ownsAll(accountId, { expenseId: payload.expenseId, categoryId: payload.categoryId }))) return notFound(change.entityId);
          // The device's id is the row's id, so a replayed change finds the row it already wrote.
          const existing = await this.prisma.expenseCategorySplit.findUnique({
            where: { id: change.entityId },
            select: { expenseId: true },
          });
          if (existing && existing.expenseId !== payload.expenseId) return notFound(change.entityId);
          if (existing && change.operation === 'create') return { entityId: change.entityId, status: 'success' };
          const data = {
            categoryId: payload.categoryId,
            amount: payload.amount,
            percentage: payload.percentage,
            notes: payload.notes,
            encryptedPayload: change.encryptedPayload,
            encryptionKeyVersion: change.encryptionKeyVersion,
          };
          await this.prisma.expenseCategorySplit.upsert({
            where: { id: change.entityId },
            create: { id: change.entityId, expenseId: payload.expenseId, ...data },
            update: data,
          });
          await touchExpenses(this.prisma, accountId, { id: payload.expenseId });
        }
      }
      // Every expense-side branch above bumps the parent expense's updatedAt (touchExpenses): the
      // junction write alone would leave it unchanged, and the public changes feed would never
      // re-deliver the expense with its new tags / project / splits.
      return { entityId: change.entityId, status: 'success' };
    } catch (error) {
      return { entityId: change.entityId, status: 'error', error: String(error) };
    }
  }

  /**
   * Every id a relation change references must belong to the caller's account (a category may also
   * be a system one). Relation rows carry no accountId of their own, so without this a member of any
   * account could link, revive or unlink rows of another account by id.
   */
  private async ownsAll(
    accountId: string,
    ids: { expenseId?: string; incomeId?: string; tagId?: string; projectId?: string; categoryId?: string },
  ): Promise<boolean> {
    const checks: Promise<unknown>[] = [];
    if (ids.expenseId !== undefined) checks.push(this.prisma.expense.findFirst({ where: { id: ids.expenseId, accountId, ...(currentActorId() ? visibleExpenseWhere() : {}) }, select: { id: true } }));
    if (ids.incomeId !== undefined) checks.push(this.prisma.income.findFirst({ where: { id: ids.incomeId, accountId }, select: { id: true } }));
    if (ids.tagId !== undefined) checks.push(this.prisma.tag.findFirst({ where: { id: ids.tagId, accountId }, select: { id: true } }));
    if (ids.projectId !== undefined) checks.push(this.prisma.project.findFirst({ where: { id: ids.projectId, accountId }, select: { id: true } }));
    if (ids.categoryId !== undefined) checks.push(this.prisma.category.findFirst({ where: { id: ids.categoryId, OR: [{ accountId }, { isSystem: true }] }, select: { id: true } }));
    const rows = await Promise.all(checks);
    return rows.length > 0 && rows.every((r) => r !== null);
  }

  async pullChanges(accountId: string, userId: string, since: Date) {
    // Get all entities updated since the given timestamp
    // 16 independent reads, run in groups of 4 so one pull does not take the connection pool (prod
    // `connection_limit=10`). Results are identical to the old single Promise.all.
    const [expenses, expenseItems, budgets, categories] = await Promise.all([
      this.prisma.expense.findMany({
        where: {
          accountId,
          updatedAt: { gt: since },
        },
        // The receipt blob never travels in a sync payload: it is read through the
        // dedicated receipt endpoints (GET /expenses/:id/receipt).
        select: EXPENSE_NO_BLOB,
      }),
      this.prisma.expenseItem.findMany({
        where: {
          expense: { accountId },
          updatedAt: { gt: since },
        },
      }),
      this.prisma.budget.findMany({
        where: {
          accountId,
          updatedAt: { gt: since },
        },
      }),
      this.prisma.category.findMany({
        where: {
          OR: [{ accountId }, { isSystem: true }],
          updatedAt: { gt: since },
        },
      }),
    ]);
    const [incomes, tags, projects, expenseTags] = await Promise.all([
      this.prisma.income.findMany({
        where: {
          accountId,
          updatedAt: { gt: since },
        },
      }),
      this.prisma.tag.findMany({ where: { accountId, updatedAt: { gt: since } } }),
      this.prisma.project.findMany({ where: { accountId, updatedAt: { gt: since } } }),
      this.prisma.expenseTag.findMany({ where: { updatedAt: { gt: since }, expense: { accountId } } }),
    ]);
    const [projectExpenses, categorySplits, portfolioHoldings, investmentTransactions] = await Promise.all([
      this.prisma.projectExpense.findMany({ where: { updatedAt: { gt: since }, project: { accountId } } }),
      this.prisma.expenseCategorySplit.findMany({
        where: { updatedAt: { gt: since }, expense: { accountId } },
        include: { expense: { select: { isPrivate: true, userId: true } } },
      }),
      this.prisma.portfolioHolding.findMany({ where: { accountId, updatedAt: { gt: since } }, include: { asset: true } }),
      this.prisma.investmentTransaction.findMany({ where: { accountId, updatedAt: { gt: since } } }),
    ]);
    const [shoppingLists, shoppingListItems, children, expenseChildren] = await Promise.all([
      this.prisma.shoppingList.findMany({ where: { accountId, updatedAt: { gt: since } } }),
      this.prisma.shoppingListItem.findMany({ where: { accountId, updatedAt: { gt: since } }, include: { shoppingList: { select: { clientId: true } } } }),
      this.prisma.child.findMany({ where: { accountId, updatedAt: { gt: since } } }),
      this.prisma.expenseChild.findMany({ where: { updatedAt: { gt: since }, expense: { accountId } } }),
    ]);

    const changes = [
      ...expenses.map((e: ExpenseRecord) => ({
        entityType: 'expense' as const,
        entityId: e.clientId,
        operation: e.isDeleted ? 'delete' as const : 'update' as const,
        data: e,
        version: e.syncVersion,
        timestamp: e.updatedAt.toISOString(),
      })),
      ...expenseItems.map((item: { id: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'expense_item' as const,
        entityId: item.id,
        operation: item.isDeleted ? 'delete' as const : 'update' as const,
        data: item,
        version: item.syncVersion,
        timestamp: item.updatedAt.toISOString(),
      })),
      ...budgets.map((b: BudgetRecord) => ({
        entityType: 'budget' as const,
        entityId: b.clientId,
        operation: b.isDeleted ? 'delete' as const : 'update' as const,
        data: b,
        version: b.syncVersion,
        timestamp: b.updatedAt.toISOString(),
      })),
      ...categories.map((c: CategoryRecord) => ({
        entityType: 'category' as const,
        entityId: c.id,
        operation: c.isDeleted ? 'delete' as const : 'update' as const,
        data: c,
        version: c.syncVersion,
        timestamp: c.updatedAt.toISOString(),
      })),
      ...incomes.map((i: { clientId: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'income' as const,
        entityId: i.clientId,
        operation: i.isDeleted ? 'delete' as const : 'update' as const,
        data: i,
        version: i.syncVersion,
        timestamp: i.updatedAt.toISOString(),
      })),
      ...tags.map((t: { id: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'tag' as const,
        entityId: t.id,
        operation: t.isDeleted ? 'delete' as const : 'update' as const,
        data: t,
        version: t.syncVersion,
        timestamp: t.updatedAt.toISOString(),
      })),
      ...projects.map((p: { clientId: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'project' as const,
        entityId: p.clientId,
        operation: p.isDeleted ? 'delete' as const : 'update' as const,
        data: p,
        version: p.syncVersion,
        timestamp: p.updatedAt.toISOString(),
      })),
      ...expenseTags.map((et: { id: string; isDeleted: boolean; updatedAt: Date }) => ({
        entityType: 'expense_tag' as const,
        entityId: et.id,
        operation: et.isDeleted ? 'delete' as const : 'update' as const,
        data: et,
        version: 1,
        timestamp: et.updatedAt.toISOString(),
      })),
      ...projectExpenses.map((pe: { id: string; isDeleted: boolean; updatedAt: Date }) => ({
        entityType: 'project_expense' as const,
        entityId: pe.id,
        operation: pe.isDeleted ? 'delete' as const : 'update' as const,
        data: pe,
        version: 1,
        timestamp: pe.updatedAt.toISOString(),
      })),
      // The split travels for the totals; its note is a detail of a private expense.
      ...categorySplits.map(({ expense, ...cs }) => ({
        entityType: 'expense_category_split' as const,
        entityId: cs.id,
        operation: cs.isDeleted ? 'delete' as const : 'update' as const,
        data:
          expense?.isPrivate && expense.userId !== userId
            ? { ...cs, notes: null, encryptedPayload: null }
            : cs,
        version: 1,
        timestamp: cs.updatedAt.toISOString(),
      })),
      ...portfolioHoldings.map((h: { clientId: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'portfolio_holding' as const,
        entityId: h.clientId,
        operation: h.isDeleted ? 'delete' as const : 'update' as const,
        data: h,
        version: h.syncVersion,
        timestamp: h.updatedAt.toISOString(),
      })),
      ...investmentTransactions.map((t: { clientId: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'investment_transaction' as const,
        entityId: t.clientId,
        operation: t.isDeleted ? 'delete' as const : 'update' as const,
        data: t,
        version: t.syncVersion,
        timestamp: t.updatedAt.toISOString(),
      })),
      ...shoppingLists.map((l: { clientId: string; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'shopping_list' as const,
        entityId: l.clientId,
        operation: l.isDeleted ? 'delete' as const : 'update' as const,
        data: l,
        version: l.syncVersion,
        timestamp: l.updatedAt.toISOString(),
      })),
      ...shoppingListItems.map((it: { clientId: string; isDeleted: boolean; syncVersion: number; updatedAt: Date; shoppingList: { clientId: string } }) => ({
        entityType: 'shopping_list_item' as const,
        entityId: it.clientId,
        operation: it.isDeleted ? 'delete' as const : 'update' as const,
        data: { ...it, shoppingListId: it.shoppingList.clientId },
        version: it.syncVersion,
        timestamp: it.updatedAt.toISOString(),
      })),
      // Child costs. A child created on the web has no clientId yet: fall back to the PK.
      ...children.map((c: { id: string; clientId: string | null; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'child' as const,
        entityId: c.clientId ?? c.id,
        operation: c.isDeleted ? 'delete' as const : 'update' as const,
        data: c,
        version: c.syncVersion,
        timestamp: c.updatedAt.toISOString(),
      })),
      // `share` is a Prisma Decimal: sent as a number, like the REST responses.
      ...expenseChildren.map((ec: { id: string; share: unknown; isDeleted: boolean; syncVersion: number; updatedAt: Date }) => ({
        entityType: 'expense_child' as const,
        entityId: ec.id,
        operation: ec.isDeleted ? 'delete' as const : 'update' as const,
        data: { ...ec, share: Number(ec.share) },
        version: ec.syncVersion,
        timestamp: ec.updatedAt.toISOString(),
      })),
    ];

    return {
      changes,
      serverTimestamp: new Date().toISOString(),
    };
  }
}

function notFound(entityId: string): SyncResult {
  return { entityId, status: 'error', error: 'Entity not found' };
}
