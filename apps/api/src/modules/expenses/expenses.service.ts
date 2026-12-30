import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto } from './dto';
import { GamificationService } from '../gamification/gamification.service';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { rebuildCategorySplits } from './expense-category-splits.util';
import { buildLocationColumns } from './expense-location.util';
import { buildExpenseColumns } from './expense-columns.util';
import {
  replaceTripShares,
  writeCreateItems,
  writeCreateProject,
  writeCreateSplits,
  writeCreateTags,
} from './expense-create-writes.util';
import { invalidateExpenseChatCache } from './expense-cache.util';
import {
  resolveExpenseCategoryId,
  resolveCategoryIdForUpdate,
} from './expense-category-resolver.util';
import { ReceiptSplitService } from '../receipt-split/receipt-split.service';
import { ExpenseCreatedHooksService, LearnableExpenseItem } from './expense-created-hooks.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { touchExpenses } from './expense-touch.util';
import {
  decodeReceiptParts,
  RECEIPT_EXTRA_PARTS_MAX,
  type StoredReceiptPart,
  writeReceiptParts,
} from './receipt-parts.util';
import { applyChildCategoryRules } from '../children/child-category-rules.util';
import { applyVehicleCategoryRules } from '../vehicles/vehicle-cost-rules.util';
import { applyPetCategoryRules } from '../pets/pet-cost-rules.util';
import { rescaleSplits } from '../../common/utils/receipt-category-split';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';
import { assertCanBePrivate, assertNotOthersPrivate, privateUntilColumn } from './expense-privacy.util';

/**
 * CRUD orchestrator for expenses. Line items live in ExpenseItemsService, the
 * receipt vault and images in ExpenseReceiptsService, `bulkUpdate` in ExpenseBulkService,
 * `mergeExpenses`/`moveToAccount` live in ExpenseCrossAccountService, and the
 * post-create fire-and-forget hook chain (anomaly check, family-feed,
 * community-prices, inflation-shield tracking, product-rule learning) lives in
 * ExpenseCreatedHooksService (see
 * docs/tech-debt/expenses-service-regrowth-after-split.md) — none of that needs
 * to live on this class. A new "what happens after an expense is created"
 * feature belongs in ExpenseCreatedHooksService, not here.
 */

@Injectable()
export class ExpensesService {
  private readonly logger = new Logger(ExpensesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
    private readonly cacheService: CacheService,
    private readonly anomalyService: AnomalyService,
    private readonly merchantRules: MerchantRulesService,
    private readonly receiptSplitService: ReceiptSplitService,
    private readonly createdHooks: ExpenseCreatedHooksService,
    @Optional() private readonly revisions?: TransactionRevisionsService,
  ) {}

  private toExpenseResponse(expense: any) {
    // The scalar FK is the OAuthClient db id: it must not leave the API either (I2).
    const { user, createdByOAuthClient, createdByOAuthClientId: _dbClientId, ...rest } = expense;
    // Child costs: `share` is a Prisma Decimal, which would serialize as a string.
    if (Array.isArray(rest.expenseChildren)) {
      rest.expenseChildren = rest.expenseChildren.map(
        (l: { expenseId: string; childId: string; share: unknown }) => ({
          expenseId: l.expenseId,
          childId: l.childId,
          share: Number(l.share),
        }),
      );
    }
    // createdByApp.id is the app's PUBLIC client id (aba_ci_…), matching the
    // public API's `created_by_app.id`; the OAuthClient db id never leaves here.
    return {
      ...rest,
      createdByUserName: user?.name ?? null,
      createdByApp: createdByOAuthClient
        ? { id: createdByOAuthClient.clientId, name: createdByOAuthClient.name }
        : null,
    };
  }

  /**
   * Invalidate every chat tool result cached for this account. Touched on
   * any expense mutation since `get_expenses`, `get_budget_status`, and
   * `get_category_breakdown` all read from the expense table.
   */
  private async invalidateChatCache(accountId: string): Promise<void> {
    await invalidateExpenseChatCache(this.cacheService, accountId);
  }

  /**
   * Resolve categoryId: if it's a valid UUID, use as-is.
   * If it's a category name, find or create by name.
   * If it's a mobile default ID (e.g. "default-exp-food---drinks"), extract name and fuzzy match.
   */
  private async resolveCategoryId(
    categoryId: string | undefined | null,
    accountId: string,
    fallbackName?: string | null,
  ): Promise<string | null> {
    return resolveExpenseCategoryId(this.prisma, categoryId, accountId, 'expense', fallbackName);
  }

  /**
   * @param options.createdByOAuthClientId the public API's OAuth app (`OAuthClient.id`) writing this
   *   row — written on the upsert's create branch only, so a repeat of the same `localId` never
   *   re-attributes a row. Deliberately an argument and NOT a dto field: the sync handler builds its
   *   dto by spreading a client payload, so a dto field would let any client forge the attribution.
   */
  async create(
    accountId: string,
    userId: string,
    dto: CreateExpenseDto,
    options: { createdByOAuthClientId?: string } = {},
  ): Promise<{ expense: any; isNew: boolean }> {
    // Populated inside the transaction below (one resolved id per dto.items
    // entry, same index) and read again afterwards by the post-create
    // fire-and-forget rule-learning block — see the comment there.
    let resolvedItemCategoryIds: Array<string | null> = [];

    // Long receipt: parts 2..N travel next to part 1 (`receiptImageBase64`), never
    // without it. Validated here as well as in the DTO — the sync handler builds
    // its dto by spreading a client payload, so class-validator is not the only door.
    let extraParts: StoredReceiptPart[] | undefined;
    if (dto.receiptImageParts !== undefined && dto.receiptImageParts !== null) {
      if (!dto.receiptImageBase64) throw new BadRequestException('parts_without_image');
      extraParts = decodeReceiptParts(dto.receiptImageParts, 0, RECEIPT_EXTRA_PARTS_MAX);
    }

    const result = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const receiptImage = dto.receiptImageBase64
        ? Buffer.from(dto.receiptImageBase64, 'base64')
        : undefined;
      const receiptMimeType = dto.receiptMimeType || (receiptImage ? 'image/jpeg' : undefined);

      // Check if this is a new expense or an update (for notification dedup)
      const existing = await tx.expense.findUnique({
        where: { accountId_clientId: { accountId, clientId: dto.localId } },
        select: { id: true, userId: true, isPrivate: true },
      });
      const isNew = !existing;
      if (existing) assertNotOthersPrivate(existing);
      if (dto.isPrivate) {
        // Only the author hides their own row; a repeat push of the same localId must not let
        // somebody else do it.
        if (existing) assertNotOthersPrivate({ isPrivate: true, userId: existing.userId });
        await assertCanBePrivate(this.prisma, accountId, dto, existing?.id);
      }

      const resolvedCategoryId = await this.resolveCategoryId(dto.categoryId, accountId, dto.categoryName);
      // ABA-660: `group` rows are written only by the budget mirror; a client cannot mint one.
      const source = dto.source === 'group' ? 'manual' : dto.source;

      // A new row of a running series (the app's "Record") becomes its template, so it must carry
      // the series' end even when the client did not send one.
      let recurringEndsOn = dto.recurringEndsOn;
      if (recurringEndsOn === undefined && dto.recurringId && !existing) {
        const sibling = await tx.expense.findFirst({
          where: { accountId, recurringId: dto.recurringId, isDeleted: false },
          orderBy: { date: 'desc' },
          select: { recurringEndsOn: true },
        });
        recurringEndsOn = sibling?.recurringEndsOn?.toISOString().slice(0, 10);
      }

      const columns = buildExpenseColumns({ ...dto, recurringEndsOn }, {
        userId,
        categoryId: resolvedCategoryId,
        source,
        receiptImage,
        receiptMimeType,
      });
      const expenseData = {
        accountId,
        userId,
        clientId: dto.localId,
        ...columns,
        privateUntil: privateUntilColumn(dto.isPrivate ? dto.privateUntil : undefined),
        ...(dto.externalRef !== undefined && { externalRef: dto.externalRef }),
        ...(options.createdByOAuthClientId && { createdByOAuthClientId: options.createdByOAuthClientId }),
      };
      const updateData = {
        ...columns,
        // The default payer is for a new row: a resend that names none must not reassign it (ABA-1102).
        paidByUserId: dto.paidByUserId,
        privateUntil: privateUntilColumn(dto.isPrivate === false ? null : dto.privateUntil),
        isDeleted: false,
      };

      const expense = await tx.expense.upsert({
        where: { accountId_clientId: { accountId, clientId: dto.localId } },
        create: expenseData,
        update: updateData,
        // Never hand the receipt blob back: it is only ever written here, read by the receipt paths.
        select: { ...EXPENSE_NO_BLOB, category: true },
      });

      // A receipt image on this push is a (new) part 1, so whatever parts 2..N the
      // row held belong to the old receipt: replace them (decision 1 of the long-
      // receipt spec). A brand-new row has none to clear; a push with no image
      // leaves the stored receipt and its parts alone.
      if (receiptImage) {
        await writeReceiptParts(tx, expense.id, extraParts ?? [], !isNew);
      }

      const resolveId = (rawCategoryId: string) => this.resolveCategoryId(rawCategoryId, accountId);
      resolvedItemCategoryIds = await writeCreateItems(tx, expense.id, dto.items, isNew, resolveId);
      await writeCreateTags(tx, accountId, expense.id, dto.tagIds);
      await writeCreateProject(tx, accountId, expense.id, dto.projectId);
      await writeCreateSplits(tx, expense.id, dto.splits, isNew, resolveId);

      const full = await tx.expense.findUnique({
        where: { id: expense.id },
        select: {
          ...EXPENSE_NO_BLOB,
          category: true,
          items: { where: { isDeleted: false }, orderBy: { sortOrder: 'asc' } },
          expenseTags: { where: { isDeleted: false }, include: { tag: true } },
          categorySplits: { where: { isDeleted: false }, include: { category: true } },
          projectExpenses: { where: { isDeleted: false }, include: { project: true } },
          user: { select: { name: true } },
          createdByOAuthClient: { select: { clientId: true, name: true } },
        },
      });

      if (full) {
        await replaceTripShares(tx, full.id, Number(full.amount), dto.splitType, dto.shares);
      }

      return { expense: this.toExpenseResponse(full), isNew };
    });

    // Fire-and-forget gamification check
    this.gamificationService
      .checkAchievements(accountId, userId)
      .catch(logFireAndForget(this.logger, 'ExpensesService.checkAchievements'));

    // Fire-and-forget cache invalidation; never block the create response.
    this.invalidateChatCache(accountId).catch(logFireAndForget(this.logger, 'ExpensesService.invalidateChatCache'));

    // Fire-and-forget post-create hook chain — only for genuinely new expenses.
    // learnableItems is computed HERE (needs both the raw dto.items and the
    // per-index resolvedItemCategoryIds computed inside the transaction above)
    // and handed to ExpenseCreatedHooksService as already-resolved data; the
    // hooks service owns everything about WHAT happens next (anomaly check,
    // family-feed, community-prices, shield tracking, product-rule learning) —
    // see docs/tech-debt/expenses-service-regrowth-after-split.md.
    if (result.isNew && result.expense) {
      const learnableItems: LearnableExpenseItem[] = (dto.items ?? [])
        .map((item, index) => ({ item, categoryId: resolvedItemCategoryIds[index] }))
        .filter((entry) => entry.categoryId && (entry.item.description?.trim() || entry.item.canonicalName?.trim()))
        .map((entry) => ({
          // Printed line first — must match ClassifyLine.ruleKey exactly.
          ruleKey: (entry.item.description?.trim() || entry.item.canonicalName?.trim()) as string,
          categoryId: entry.categoryId as string,
        }));

      void this.createdHooks
        .onExpenseCreated(accountId, userId, result.expense, learnableItems, {
          mergeWithExpenseId: dto.mergeWithExpenseId,
          scanAttestation: dto.scanAttestation,
        })
        .catch(logFireAndForget(this.logger, 'ExpensesService.onExpenseCreated'));
      // A child's category rule attributes the new expense (ABA-802).
      void applyChildCategoryRules(this.prisma, accountId).catch(
        logFireAndForget(this.logger, 'ExpensesService.applyChildCategoryRules#create'),
      );
      void applyVehicleCategoryRules(this.prisma, accountId).catch(
        logFireAndForget(this.logger, 'ExpensesService.applyVehicleCategoryRules#create'),
      );
      void applyPetCategoryRules(this.prisma, accountId).catch(
        logFireAndForget(this.logger, 'ExpensesService.applyPetCategoryRules#create'),
      );
    }

    return result;
  }

  async findAll(accountId: string, filters: ExpenseFiltersDto) {
    const { page = 1, limit = 20, startDate, endDate, categoryId, search } = filters;
    const skip = (page - 1) * limit;

    const where: any = {
      accountId,
      isDeleted: false,
    };

    if (startDate) {
      where.date = { ...where.date, gte: new Date(startDate) };
    }
    if (endDate) {
      where.date = { ...where.date, lte: new Date(endDate) };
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
    if (filters.source) {
      where.source = filters.source;
    }
    if (filters.isDebt !== undefined) {
      where.isDebt = filters.isDebt;
    }
    if (filters.isDebtRepayment !== undefined) {
      where.isDebtRepayment = filters.isDebtRepayment;
    }

    const [expenses, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        select: {
          id: true,
          userId: true,
          accountId: true,
          clientId: true,
          categoryId: true,
          amount: true,
          discountAmount: true,
          depositAmount: true,
          tipAmount: true,
          paymentMethod: true,
          paymentCard: true,
          worthIt: true,
          isCleared: true,
          isPrivate: true,
          privateUntil: true,
          currencyCode: true,
          description: true,
          notes: true,
          merchant: true,
          date: true,
          time: true,
          locationLat: true,
          locationLng: true,
          locationName: true,
          receiptUrl: true,
          isRecurring: true,
          recurringId: true,
          recurringPeriod: true,
          recurringEndsOn: true,
          source: true,
          externalRef: true,
          isDebt: true,
          isDebtRepayment: true,
          isPlanned: true,
          isSplitReceivable: true,
          userSubscriptionId: true,
          paidByUserId: true,
          debtContactName: true,
          debtDueDate: true,
          relatedDebtIncomeId: true,
          isDeleted: true,
          syncVersion: true,
          encryptedPayload: true,
          encryptionKeyVersion: true,
          createdAt: true,
          updatedAt: true,
          category: true,
          items: {
            where: { isDeleted: false },
            orderBy: { sortOrder: 'asc' },
          },
          expenseTags: {
            where: { isDeleted: false },
            include: { tag: true },
          },
          // Child costs: whole-expense attribution (line attribution is `items[].childId`).
          expenseChildren: {
            where: { isDeleted: false },
            select: { expenseId: true, childId: true, share: true },
          },
          categorySplits: {
            where: { isDeleted: false },
            include: { category: true },
          },
          projectExpenses: {
            where: { isDeleted: false },
            include: { project: true },
          },
          user: { select: { name: true } },
          createdByOAuthClient: { select: { clientId: true, name: true } },
        },
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      data: expenses.map(e => this.toExpenseResponse(e)),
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
    const expense = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id }, { clientId: id }],
      },
      select: {
        ...EXPENSE_NO_BLOB,
        category: true,
        items: { where: { isDeleted: false }, orderBy: { sortOrder: 'asc' } },
        expenseTags: { where: { isDeleted: false }, include: { tag: true } },
        expenseChildren: { where: { isDeleted: false }, select: { expenseId: true, childId: true, share: true } },
        categorySplits: { where: { isDeleted: false }, include: { category: true } },
        projectExpenses: { where: { isDeleted: false }, include: { project: true } },
        user: { select: { name: true } },
        createdByOAuthClient: { select: { clientId: true, name: true } },
      },
    });

    if (!expense) {
      throw new NotFoundException('Expense not found');
    }

    return this.toExpenseResponse(expense);
  }

  async update(accountId: string, id: string, dto: UpdateExpenseDto, editorUserId?: string) {
    const expense = await this.findOne(accountId, id);
    assertNotOthersPrivate(expense);
    const willBePrivate: boolean = dto.isPrivate ?? !!expense.isPrivate;
    if (dto.isPrivate !== undefined && dto.isPrivate !== !!expense.isPrivate) {
      assertNotOthersPrivate({ isPrivate: true, userId: expense.userId });
    }
    if (willBePrivate) {
      // The merged state: an edit must not turn a private row into one that shows itself.
      await assertCanBePrivate(this.prisma, accountId, {
        isDebt: dto.isDebt ?? expense.isDebt,
        isDebtRepayment: dto.isDebtRepayment ?? expense.isDebtRepayment,
        isRecurring: dto.isRecurring ?? expense.isRecurring,
        source: expense.source,
        encryptedPayload: dto.encryptedPayload ?? expense.encryptedPayload,
        shares: dto.shares,
      }, expense.isPrivate ? undefined : expense.id);
    }
    // ABA-660: a budget-mirror share row's amount, currency and date follow the group (the mirror
    // re-syncs them); the user owns everything else on it, the category above all.
    const mirrorOwned = expense.source === 'group';
    // Tri-state on purpose: a string sets the category, `null` clears it on an
    // explicit request, and `undefined` leaves it alone. The old code mapped an
    // UNRESOLVABLE id to `null` as well, which erased a category the row
    // already had (ABA-566).
    const resolvedCategoryId = await resolveCategoryIdForUpdate(
      this.prisma,
      dto.categoryId,
      accountId,
    );

    return this.prisma.$transaction(async (tx: PrismaClient) => {
      const expenseUpdateData = {
          amount: mirrorOwned ? undefined : dto.amount,
          discountAmount: dto.discountAmount,
          depositAmount: dto.depositAmount,
        tipAmount: dto.tipAmount,
        paymentMethod: dto.paymentMethod,
        paymentCard: dto.paymentCard,
        worthIt: dto.worthIt,
        isCleared: dto.isCleared,
          isPrivate: dto.isPrivate,
          privateUntil: privateUntilColumn(willBePrivate ? dto.privateUntil : null),
          currencyCode: mirrorOwned ? undefined : dto.currencyCode,
          description: dto.description,
          notes: dto.notes,
          merchant: dto.merchant === undefined ? undefined : dto.merchant,
          categoryId: resolvedCategoryId,
          date: dto.date && !mirrorOwned ? new Date(dto.date) : undefined,
          time: dto.time,
          ...buildLocationColumns(dto.location),
          isRecurring: dto.isRecurring,
          recurringId: dto.recurringId,
          recurringPeriod: dto.recurringPeriod,
          recurringEndsOn: dto.recurringEndsOn ? new Date(dto.recurringEndsOn) : dto.recurringEndsOn,
          isDebt: dto.isDebt,
          isDebtRepayment: dto.isDebtRepayment,
          debtContactName: dto.debtContactName,
          debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : dto.debtDueDate === null ? null : undefined,
          relatedDebtIncomeId: dto.relatedDebtIncomeId,
          paidByUserId: dto.paidByUserId,
          syncVersion: { increment: 1 },
          ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
          ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
        };

      await tx.expense.update({
        where: { id: expense.id },
        select: { id: true },
        data: expenseUpdateData,
      });

      // A corrected amount (OCR read 240, the user makes it 200) leaves any
      // stored split summing to the OLD figure, which silently breaks the
      // Σ splits === amount invariant analytics depends on. Re-derive from the
      // persisted item categories against the new amount; the split is removed
      // when they no longer reconcile. Runs inside the transaction so a failure
      // rolls the amount edit back rather than committing a drifted pair.
      // A 0 beside a ciphertext is the mask of an encrypted amount, not a new amount: rebuilding
      // against it would wipe the split.
      const amountMasked = !!dto.encryptedPayload && Number(dto.amount) === 0;
      if (!mirrorOwned && !amountMasked && dto.amount !== undefined && Number(dto.amount) !== Number(expense.amount)) {
        await rebuildCategorySplits(tx, expense.id, Number(dto.amount));
      }

      // Update tag associations if provided
      if (dto.tagIds !== undefined) {
        // Soft-delete existing expense tags
        await tx.expenseTag.updateMany({
          where: { expenseId: expense.id, isDeleted: false },
          data: { isDeleted: true },
        });

        // Create new expense tags (skip tags that don't exist on server yet)
        if (dto.tagIds.length > 0) {
          const existingTags = await tx.tag.findMany({
            where: { accountId, OR: [{ id: { in: dto.tagIds } }, { clientId: { in: dto.tagIds } }] }, // never another account's tag (ABA-809)
            select: { id: true },
          });
          const validTagIds = existingTags.map((t: { id: string }) => t.id);

          if (validTagIds.length > 0) {
            await tx.expenseTag.createMany({
              data: validTagIds.map((tagId: string) => ({
                expenseId: expense.id,
                tagId,
              })),
              skipDuplicates: true,
            });
            // skipDuplicates skips a link soft-deleted above (unique on the pair), so revive
            // the re-sent ones explicitly.
            await tx.expenseTag.updateMany({
              where: { expenseId: expense.id, tagId: { in: validTagIds } },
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
        // Resolve the project by server id OR clientId, scoped to the account (mirrors
        // create()). An unknown project (not synced yet) leaves the existing link intact
        // rather than dropping it; only an explicit null clears.
        const project = dto.projectId
          ? await tx.project.findFirst({
              where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
              select: { id: true },
            })
          : null;
        if (!dto.projectId || project) {
          // Soft-delete existing project associations
          await tx.projectExpense.updateMany({
            where: { expenseId: expense.id, isDeleted: false },
            data: { isDeleted: true },
          });
          if (project) {
            await tx.projectExpense.upsert({
              where: { projectId_expenseId: { projectId: project.id, expenseId: expense.id } },
              create: { projectId: project.id, expenseId: expense.id },
              update: { isDeleted: false },
            });
          }
        }
      }

      await replaceTripShares(
        tx,
        expense.id,
        Number(dto.amount ?? expense.amount),
        dto.splitType,
        dto.shares,
      );

      // The line items and tags are hidden or shown along with the row, but `/sync/pull` finds
      // them by their own `updatedAt`.
      if (dto.isPrivate !== undefined && dto.isPrivate !== !!expense.isPrivate) {
        const touched = { where: { expenseId: expense.id }, data: { updatedAt: new Date() } };
        await tx.expenseItem.updateMany(touched);
        await tx.expenseTag.updateMany(touched);
      }

      const refreshed = await tx.expense.findUnique({
        where: { id: expense.id },
        select: {
          ...EXPENSE_NO_BLOB,
          category: true,
          items: { where: { isDeleted: false }, orderBy: { sortOrder: 'asc' } },
          expenseTags: { where: { isDeleted: false }, include: { tag: true } },
          categorySplits: { where: { isDeleted: false }, include: { category: true } },
          projectExpenses: { where: { isDeleted: false }, include: { project: true } },
          user: { select: { name: true } },
          createdByOAuthClient: { select: { clientId: true, name: true } },
        },
      });
      await this.revisions?.record(tx, {
        accountId,
        userId: editorUserId,
        entityType: 'expense',
        entityId: expense.id,
        before: expense as any,
        after: refreshed as any,
      });
      return refreshed;
    }).then((updated) => {
      this.invalidateChatCache(accountId).catch(logFireAndForget(this.logger, 'ExpensesService.invalidateChatCache'));
      if (willBePrivate && !expense.isPrivate) {
        void this.createdHooks
          .retractShared(accountId, expense.id)
          .catch(logFireAndForget(this.logger, 'ExpensesService.retractShared'));
      }
      // A learned rule is an account-wide list of merchant names. The edit form sends categoryId on
      // every save, so only a real change of the category or the merchant is a correction.
      const merchantNormalized = updated?.merchant?.trim().toLowerCase();
      const corrected =
        resolvedCategoryId !== expense.categoryId ||
        merchantNormalized !== expense.merchant?.trim().toLowerCase();
      if (!willBePrivate && merchantNormalized && dto.categoryId !== undefined && resolvedCategoryId && corrected) {
        this.merchantRules
          .upsertRule(accountId, merchantNormalized, resolvedCategoryId)
          .catch(logFireAndForget(this.logger, 'ExpensesService.upsertMerchantRule'));
      }
      // A category change can bring the expense into, or out of, a child's category rule (ABA-802).
      if (dto.categoryId !== undefined) {
        void applyChildCategoryRules(this.prisma, accountId).catch(
          logFireAndForget(this.logger, 'ExpensesService.applyChildCategoryRules#update'),
        );
        void applyVehicleCategoryRules(this.prisma, accountId).catch(
          logFireAndForget(this.logger, 'ExpensesService.applyVehicleCategoryRules#update'),
        );
        void applyPetCategoryRules(this.prisma, accountId).catch(
          logFireAndForget(this.logger, 'ExpensesService.applyPetCategoryRules#update'),
        );
      }
      return updated ? this.toExpenseResponse(updated) : updated;
    });
  }

  async remove(accountId: string, id: string) {
    const expense = await this.findOne(accountId, id);
    assertNotOthersPrivate(expense);

    await this.prisma.expense.update({
      where: { id: expense.id },
      select: { id: true },
      data: {
        isDeleted: true,
        syncVersion: { increment: 1 },
      },
    });

    this.invalidateChatCache(accountId).catch(logFireAndForget(this.logger, 'ExpensesService.invalidateChatCache'));
    // Resolving a duplicate by deleting the expense must also clear any anomaly
    // alert that deep-links to it, or the alert dead-ends on "Expense not found".
    void this.anomalyService.dismissForExpense(accountId, expense.id);
    // A deleted receipt's guest split links must stop resolving. isDeleted does NOT
    // fire the Prisma onDelete:Cascade (that only fires on a genuine hard delete),
    // so the split's debt rows and participant expiry must be handled explicitly.
    // No-ops when the expense was never split. void-and-never-throw, same shape as
    // dismissForExpense above. Real DI (ExpensesModule imports ReceiptSplitModule;
    // no cycle — see expenses.module.ts), not a standalone-function import: the
    // module-cycle check confirmed DebtsModule (ReceiptSplitModule's only
    // dependency) imports nothing, so there is no path back to ExpensesModule.
    void this.receiptSplitService.expireForExpense(expense.id);

    return { success: true };
  }

  async stopRecurring(accountId: string, id: string) {
    const expense = await this.findOne(accountId, id);
    const data = { isRecurring: false, syncVersion: { increment: 1 } };
    const recurringId = (expense as { recurringId?: string | null }).recurringId;
    if (recurringId) {
      // Stop the whole series: the cron picks the latest still-recurring row per
      // recurringId, so flipping only this one would hand it an older, already-due row.
      await this.prisma.expense.updateMany({
        where: { accountId, recurringId, isDeleted: false },
        data,
      });
    } else {
      await this.prisma.expense.update({ where: { id: expense.id }, data, select: { id: true } });
    }
    this.invalidateChatCache(accountId).catch(logFireAndForget(this.logger, 'ExpensesService.invalidateChatCache'));
    return { id: expense.id, isRecurring: false };
  }

  /** The end belongs to the series, so it is written to every live row of it (as stopRecurring). */
  async setRecurringEnd(accountId: string, id: string, endsOn: string | null) {
    const expense = await this.findOne(accountId, id);
    const recurringId = (expense as { recurringId?: string | null }).recurringId;
    if (!recurringId) throw new BadRequestException('not_recurring');
    const recurringEndsOn = endsOn ? new Date(endsOn.slice(0, 10)) : null;
    await this.prisma.expense.updateMany({
      where: { accountId, recurringId, isDeleted: false },
      data: { recurringEndsOn, syncVersion: { increment: 1 } },
    });
    this.invalidateChatCache(accountId).catch(logFireAndForget(this.logger, 'ExpensesService.invalidateChatCache'));
    return { id: expense.id, recurringEndsOn };
  }

  async getByClientId(accountId: string, clientId: string) {
    return this.prisma.expense.findUnique({
      where: { accountId_clientId: { accountId, clientId } },
      select: EXPENSE_NO_BLOB,
    });
  }

  // ---- Category Splits ----

  async setSplits(
    accountId: string,
    expenseId: string,
    splits: Array<{ categoryId: string; amount: number; percentage: number; notes?: string }>,
  ) {
    const expense = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
      select: { id: true, isPrivate: true, userId: true, amount: true, encryptedPayload: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    assertNotOthersPrivate(expense);

    // Every split's category resolved inside THIS account (server id, clientId or name). The
    // raw id was written as-is once, so another account's category could be attached and its
    // name returned through the include below (ABA-809).
    const resolvedCategoryIds: string[] = [];
    for (const split of splits) {
      const resolved = await this.resolveCategoryId(split.categoryId, accountId);
      if (!resolved) throw new BadRequestException(`Unknown category: ${split.categoryId}`);
      resolvedCategoryIds.push(resolved);
    }

    const shares = this.fitSplitsToAmount(splits, expense);

    return this.prisma.$transaction(async (tx: PrismaClient) => {
      // Soft-delete existing splits
      await tx.expenseCategorySplit.updateMany({
        where: { expenseId: expense.id, isDeleted: false },
        data: { isDeleted: true },
      });

      // Create new splits
      if (splits.length > 0) {
        await tx.expenseCategorySplit.createMany({
          data: splits.map((split, i) => ({
            expenseId: expense.id,
            categoryId: resolvedCategoryIds[i],
            amount: shares ? shares[i].amount : split.amount,
            percentage: shares ? shares[i].percentage : split.percentage,
            notes: split.notes,
          })),
        });
      }

      // Only child rows changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
      await touchExpenses(tx, accountId, { id: expense.id });

      const result = await tx.expense.findUnique({
        where: { id: expense.id },
        select: {
          ...EXPENSE_NO_BLOB,
          category: true,
          items: { where: { isDeleted: false } },
          expenseTags: { where: { isDeleted: false }, include: { tag: true } },
          categorySplits: { where: { isDeleted: false }, include: { category: true } },
          projectExpenses: { where: { isDeleted: false }, include: { project: true } },
          user: { select: { name: true } },
          createdByOAuthClient: { select: { clientId: true, name: true } },
        },
      });
      return result ? this.toExpenseResponse(result) : result;
    });
  }

  /**
   * Analytics needs the split to sum to the expense amount exactly. The app may send one measured
   * against an amount edit that has not reached the server yet, so a different sum is scaled, not
   * refused. `null` = keep the figures as sent: there is no readable amount to fit them to.
   */
  private fitSplitsToAmount(
    splits: Array<{ amount: number }>,
    expense: { amount: unknown; encryptedPayload?: string | null },
  ): Array<{ amount: number; percentage: number }> | null {
    const total = Number(expense.amount);
    const amountMasked = !!expense.encryptedPayload && total === 0;
    if (splits.length === 0 || amountMasked || total <= 0) return null;

    // Keyed by position, not category: the result comes back reordered.
    const scaled = rescaleSplits(splits.map((s, i) => ({ categoryId: String(i), amount: s.amount })), total);
    if (scaled.length !== splits.length) throw new BadRequestException('Split amounts do not fit the expense amount');
    const byIndex = new Map(scaled.map((s) => [s.categoryId, s]));
    return splits.map((_, i) => byIndex.get(String(i))!);
  }

  async removeSplits(accountId: string, expenseId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
      select: { id: true, isPrivate: true, userId: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    assertNotOthersPrivate(expense);

    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expenseCategorySplit.updateMany({
        where: { expenseId: expense.id, isDeleted: false },
        data: { isDeleted: true },
      });
      await touchExpenses(tx, accountId, { id: expense.id });
    });

    return { success: true };
  }
}
