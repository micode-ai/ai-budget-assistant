import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { CreateIncomeDto, UpdateIncomeDto, IncomeFiltersDto } from './dto';
import { GamificationService } from '../gamification/gamification.service';
import { FamilyFeedService } from '../family-feed/family-feed.service';
import { WalletCurrencyService } from '../wallet/wallet-currency.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
import { ucKey } from '../ai/services/user-context-builder.service';
import {
  resolveExpenseCategoryId,
  resolveCategoryIdForUpdate,
} from '../expenses/expense-category-resolver.util';
import { resolveChildIdForWrite } from '../children/child-resolver.util';

const incomeInclude = {
  category: true,
  incomeTags: { where: { isDeleted: false }, include: { tag: true } },
  projectIncomes: { where: { isDeleted: false }, include: { project: true } },
  user: { select: { name: true } },
  createdByOAuthClient: { select: { clientId: true, name: true } },
} satisfies Prisma.IncomeInclude;

type IncomeWithRelations = Prisma.IncomeGetPayload<{ include: typeof incomeInclude }>;
type IncomeResponse = Omit<IncomeWithRelations, 'user' | 'createdByOAuthClient' | 'createdByOAuthClientId'> & {
  createdByUserName: string | null;
  createdByApp: { id: string; name: string } | null;
};

@Injectable()
export class IncomesService {
  private readonly logger = new Logger(IncomesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly gamificationService: GamificationService,
    @Optional() private readonly familyFeed?: FamilyFeedService,
    @Optional() private readonly walletCurrency?: WalletCurrencyService,
    @Optional() private readonly groupMirror?: GroupBudgetMirrorService,
    @Optional() private readonly revisions?: TransactionRevisionsService,
  ) {}

  private toIncomeResponse(income: IncomeWithRelations): IncomeResponse {
    // The scalar FK is the OAuthClient db id: it must not leave the API.
    const { user, createdByOAuthClient, createdByOAuthClientId: _dbClientId, ...rest } = income;
    return {
      ...rest,
      createdByUserName: user?.name ?? null,
      // id is the app's PUBLIC client id (aba_ci_…), like expenses; the db id never leaves here.
      createdByApp: createdByOAuthClient
        ? { id: createdByOAuthClient.clientId, name: createdByOAuthClient.name }
        : null,
    };
  }

  /**
   * Delegates to the shared resolver. This used to be a third private copy
   * that matched a name across EVERY account and accepted any account's UUID,
   * so an income could be filed under another account's category (ABA-566).
   * `kind: 'income'` keeps auto-created categories on the income side.
   */
  private async resolveCategoryId(
    categoryId: string | undefined | null,
    accountId: string,
    fallbackName?: string | null,
  ): Promise<string | null> {
    return resolveExpenseCategoryId(this.prisma, categoryId, accountId, 'income', fallbackName);
  }

  /**
   * @param opts.createdByOAuthClientId the public API's OAuth app (`OAuthClient.id`) writing this
   *   income. Set on the upsert's `create` branch only: a resent create must never re-attribute a
   *   row an earlier request already made.
   */
  async create(
    accountId: string,
    userId: string,
    dto: CreateIncomeDto,
    opts: { createdByOAuthClientId?: string } = {},
  ) {
    return (await this.createWithStatus(accountId, userId, dto, opts)).income;
  }

  /**
   * `create`, also reporting whether the row was newly made (a repeat of the same `localId` takes
   * the upsert's update branch: `isNew: false`). Mirrors `ExpensesService.create`; the public API
   * needs it so a racing repeat of an `Idempotency-Key` answers 200 instead of 201.
   */
  async createWithStatus(
    accountId: string,
    userId: string,
    dto: CreateIncomeDto,
    opts: { createdByOAuthClientId?: string } = {},
  ) {
    let isNew = true;
    const result = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const existing = await tx.income.findUnique({
        where: { accountId_clientId: { accountId, clientId: dto.localId } },
        select: { id: true },
      });
      isNew = !existing;
      const resolvedCategoryId = await this.resolveCategoryId(dto.categoryId, accountId, dto.categoryName);
      // Child costs (800+): tri-state, resolved within the account to the server PK.
      const childBenefitChildId = await resolveChildIdForWrite(tx, accountId, dto.childBenefitChildId);

      const incomeData = {
        accountId,
        userId,
        clientId: dto.localId,
        amount: dto.amount,
        currencyCode: dto.currencyCode,
        description: dto.description,
        notes: dto.notes,
        categoryId: resolvedCategoryId,
        date: new Date(dto.date),
        source: dto.source ?? 'manual',
        isDebt: dto.isDebt ?? false,
        isDebtRepayment: dto.isDebtRepayment ?? false,
        debtContactName: dto.debtContactName,
        debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
        relatedDebtExpenseId: dto.relatedDebtExpenseId,
        childBenefitChildId: childBenefitChildId ?? null,
        ...(opts.createdByOAuthClientId && { createdByOAuthClientId: opts.createdByOAuthClientId }),
        // E2EE: pass through encrypted payload if provided
        ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
        ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
      };

      const incomeUpdateData = {
          amount: dto.amount,
          currencyCode: dto.currencyCode,
          description: dto.description,
          notes: dto.notes,
          categoryId: resolvedCategoryId,
          date: new Date(dto.date),
          isDeleted: false,
          isDebt: dto.isDebt ?? false,
          isDebtRepayment: dto.isDebtRepayment ?? false,
          debtContactName: dto.debtContactName,
          debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
          relatedDebtExpenseId: dto.relatedDebtExpenseId,
          childBenefitChildId,
          ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
          ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
        };

      const income = await tx.income.upsert({
        where: { accountId_clientId: { accountId, clientId: dto.localId } },
        create: incomeData,
        update: incomeUpdateData,
        include: { category: true },
      });

      // Create tag associations if provided (skip silently if tags don't exist on server yet)
      if (dto.tagIds && dto.tagIds.length > 0) {
        const existingTags = await tx.tag.findMany({
          where: { accountId, OR: [{ id: { in: dto.tagIds } }, { clientId: { in: dto.tagIds } }] }, // never another account's tag (ABA-809)
          select: { id: true },
        });
        const validTagIds = existingTags.map((t: { id: string }) => t.id);

        if (validTagIds.length > 0) {
          await tx.incomeTag.createMany({
            data: validTagIds.map((tagId: string) => ({
              incomeId: income.id,
              tagId,
            })),
            skipDuplicates: true,
          });
          await tx.tag.updateMany({
            where: { id: { in: validTagIds } },
            data: { usageCount: { increment: 1 } },
          });
        }
      }

      // Create project association if provided (try by id first, then by clientId)
      if (dto.projectId) {
        // By server id OR clientId, inside this account only — a bare findUnique once linked
        // another account's project to this row (ABA-809).
        const project = await tx.project.findFirst({
          where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
          select: { id: true },
        });
        if (project) {
          await tx.projectIncome.upsert({
            where: { projectId_incomeId: { projectId: project.id, incomeId: income.id } },
            create: { projectId: project.id, incomeId: income.id },
            update: { isDeleted: false },
          });
        }
      }

      const full = await tx.income.findUnique({
        where: { id: income.id },
        include: incomeInclude,
      });
      return full ? this.toIncomeResponse(full) : full;
    });

    // Fire-and-forget gamification check and cache invalidation
    this.gamificationService
      .checkAchievements(accountId, userId)
      .catch(logFireAndForget(this.logger, 'IncomesService.checkAchievements'));
    this.cache.del(ucKey(accountId)).catch(logFireAndForget(this.logger, 'IncomesService.invalidateUserContextCache'));
    this.cache
      .delByPrefix(`chart:${accountId}:`)
      .catch(logFireAndForget(this.logger, 'IncomesService.invalidateChartCache'));

    // fire-and-forget: record in family feed (non-personal accounts only)
    if (result) {
      void this.familyFeed
        ?.recordEvent(accountId, userId, 'INCOME_ADDED', result.id, {
          amount: Number(result.amount),
          currency: result.currencyCode,
        })
        .catch(logFireAndForget(this.logger, 'IncomesService.recordEvent'));

      // fire-and-forget: income in a currency the wallet has no row for yet
      // must still produce a balance card instead of being invisible until
      // somebody sets an initial balance by hand (ABA-431). Never throws.
      void this.walletCurrency
        ?.ensureCurrencies(accountId, userId, [result.currencyCode])
        .catch(logFireAndForget(this.logger, 'IncomesService.ensureCurrencies'));

      // ABA-660: an incoming transfer may be a settlement of one of the user's groups (budget mirror).
      this.groupMirror?.afterPersonalWrite(accountId, userId);
    }

    return { income: result, isNew };
  }

  async findAll(accountId: string, filters: IncomeFiltersDto) {
    const { page = 1, limit = 20, startDate, endDate, categoryId, search } = filters;
    const skip = (page - 1) * limit;

    const where: Prisma.IncomeWhereInput = {
      accountId,
      isDeleted: false,
    };

    if (startDate || endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (startDate) dateFilter.gte = new Date(startDate);
      if (endDate) dateFilter.lte = new Date(endDate);
      where.date = dateFilter;
    }
    if (categoryId) {
      where.categoryId = categoryId;
    }
    if (search) {
      where.OR = [
        { description: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (filters.isDebt !== undefined) {
      where.isDebt = filters.isDebt;
    }
    if (filters.isDebtRepayment !== undefined) {
      where.isDebtRepayment = filters.isDebtRepayment;
    }

    const [incomes, total] = await Promise.all([
      this.prisma.income.findMany({
        where,
        include: incomeInclude,
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.income.count({ where }),
    ]);

    return {
      data: incomes.map(i => this.toIncomeResponse(i)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(accountId: string, id: string) {
    const income = await this.prisma.income.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id }, { clientId: id }],
      },
      include: incomeInclude,
    });

    if (!income) {
      throw new NotFoundException('Income not found');
    }

    return this.toIncomeResponse(income);
  }

  async update(accountId: string, id: string, dto: UpdateIncomeDto, editorUserId?: string) {
    const income = await this.findOne(accountId, id);
    // Tri-state, see resolveCategoryIdForUpdate: an unresolvable id must not
    // erase the stored category (ABA-566).
    const resolvedCategoryId = await resolveCategoryIdForUpdate(
      this.prisma,
      dto.categoryId,
      accountId,
      'income',
    );
    const childBenefitChildId = await resolveChildIdForWrite(this.prisma, accountId, dto.childBenefitChildId);

    const result = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const incomeUpdData = {
          amount: dto.amount,
          currencyCode: dto.currencyCode,
          description: dto.description,
          notes: dto.notes,
          categoryId: resolvedCategoryId,
          date: dto.date ? new Date(dto.date) : undefined,
          isDebt: dto.isDebt,
          isDebtRepayment: dto.isDebtRepayment,
          debtContactName: dto.debtContactName,
          debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : dto.debtDueDate === null ? null : undefined,
          relatedDebtExpenseId: dto.relatedDebtExpenseId,
          childBenefitChildId,
          syncVersion: { increment: 1 },
          ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
          ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
        };

      await tx.income.update({
        where: { id: income.id },
        data: incomeUpdData,
      });

      // Update tag associations if provided
      if (dto.tagIds !== undefined) {
        await tx.incomeTag.updateMany({
          where: { incomeId: income.id, isDeleted: false },
          data: { isDeleted: true },
        });

        if (dto.tagIds.length > 0) {
          const existingTags = await tx.tag.findMany({
            where: { accountId, OR: [{ id: { in: dto.tagIds } }, { clientId: { in: dto.tagIds } }] }, // never another account's tag (ABA-809)
            select: { id: true },
          });
          const validTagIds = existingTags.map((t: { id: string }) => t.id);

          if (validTagIds.length > 0) {
            await tx.incomeTag.createMany({
              data: validTagIds.map((tagId: string) => ({
                incomeId: income.id,
                tagId,
              })),
              skipDuplicates: true,
            });
            // skipDuplicates skips a link soft-deleted above (unique on the pair), so revive
            // the re-sent ones explicitly.
            await tx.incomeTag.updateMany({
              where: { incomeId: income.id, tagId: { in: validTagIds } },
              data: { isDeleted: false },
            });
            await tx.tag.updateMany({
              where: { id: { in: validTagIds } },
              data: { usageCount: { increment: 1 } },
            });
          }
        }
      }

      // Update project association if provided
      if (dto.projectId !== undefined) {
        await tx.projectIncome.updateMany({
          where: { incomeId: income.id, isDeleted: false },
          data: { isDeleted: true },
        });
        if (dto.projectId) {
          // Scoped to the account, by server id or clientId; the resolved PK is what gets linked (ABA-809).
          const project = await tx.project.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
            select: { id: true },
          });
          if (project) {
            await tx.projectIncome.upsert({
              where: { projectId_incomeId: { projectId: project.id, incomeId: income.id } },
              create: { projectId: project.id, incomeId: income.id },
              update: { isDeleted: false },
            });
          }
        }
      }

      const updated = await tx.income.findUnique({
        where: { id: income.id },
        include: incomeInclude,
      });
      await this.revisions?.record(tx, {
        accountId,
        userId: editorUserId,
        entityType: 'income',
        entityId: income.id,
        before: income as any,
        after: updated as any,
      });
      return updated ? this.toIncomeResponse(updated) : updated;
    });
    this.cache.del(ucKey(accountId)).catch(logFireAndForget(this.logger, 'IncomesService.invalidateUserContextCache'));
    this.cache
      .delByPrefix(`chart:${accountId}:`)
      .catch(logFireAndForget(this.logger, 'IncomesService.invalidateChartCache'));
    return result;
  }

  async remove(accountId: string, id: string) {
    const income = await this.findOne(accountId, id);

    await this.prisma.income.update({
      where: { id: income.id },
      data: {
        isDeleted: true,
        syncVersion: { increment: 1 },
      },
    });

    this.cache.del(ucKey(accountId)).catch(logFireAndForget(this.logger, 'IncomesService.invalidateUserContextCache'));
    this.cache
      .delByPrefix(`chart:${accountId}:`)
      .catch(logFireAndForget(this.logger, 'IncomesService.invalidateChartCache'));
    return { success: true };
  }

  async getByClientId(accountId: string, clientId: string) {
    return this.prisma.income.findUnique({
      where: { accountId_clientId: { accountId, clientId } },
    });
  }
}
