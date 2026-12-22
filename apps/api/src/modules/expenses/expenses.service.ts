import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { buildReceiptVaultWhere } from './receipt-vault-where.util';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto, ReceiptVaultFiltersDto, CreateExpenseItemDto, UpdateExpenseItemDto } from './dto';
import { GamificationService } from '../gamification/gamification.service';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { resolveShares } from './trip-share-calculator';
import { buildCategorySplits, rescaleSplits } from '../../common/utils/receipt-category-split';
import { buildLocationColumns } from './expense-location.util';
import { invalidateExpenseChatCache } from './expense-cache.util';
import {
  resolveExpenseCategoryId,
  resolveCategoryIdForUpdate,
} from './expense-category-resolver.util';
import { ReceiptSplitService } from '../receipt-split/receipt-split.service';
import { ExpenseCreatedHooksService, LearnableExpenseItem } from './expense-created-hooks.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { touchExpenses } from './expense-touch.util';
import type { ReceiptImagePart } from '@budget/shared-types';
import {
  decodeReceiptParts,
  RECEIPT_EXTRA_PARTS_MAX,
  RECEIPT_PARTS_MAX_TOTAL,
  type StoredReceiptPart,
} from './receipt-parts.util';
import { applyChildCategoryRules } from '../children/child-category-rules.util';
import { applyVehicleCategoryRules } from '../vehicles/vehicle-cost-rules.util';
import { applyPetCategoryRules } from '../pets/pet-cost-rules.util';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';
import { assertCanBePrivate, assertNotOthersPrivate, privateUntilColumn } from './expense-privacy.util';

/**
 * CRUD orchestrator for expenses. `bulkUpdate` lives in ExpenseBulkService,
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
   * Re-derives an expense's category splits from its persisted line-item
   * categories, and removes them when they can no longer be derived.
   *
   * The auto-split rests on one invariant: Σ split amounts === expense amount,
   * exactly, to the cent. `analytics.service.ts` computes the period total from
   * `expense.amount` (line 194) but groups by splits (line 218), so a set that
   * does not add up makes the breakdown disagree with the total and corrupts
   * every percentage the user sees. Creation enforces the invariant; this is
   * what defends it afterwards, on the two paths that can break it — an amount
   * edit and an item edit.
   *
   * Re-derivation is exactly why `expense_items.category_id` is persisted (see
   * the design spec's Storage section) — no LLM call is involved. It degrades to
   * removal on its own: when the items no longer reconcile with the amount,
   * `buildCategorySplits`'s tolerance gate returns `[]` and the split disappears.
   * Refusing to show a split beats showing a wrong one — the same philosophy as
   * the tolerance gate itself.
   *
   * All arithmetic comes from `buildCategorySplits`; nothing here computes,
   * rounds or redistributes an amount.
   *
   * Account scoping lives in the caller: `expensePk` is always the output of
   * `findOne`/`resolveExpenseRow`, both of which filter on `accountId`.
   * `expense_items` and `expense_category_splits` carry no accountId of their
   * own and are scoped through that resolved expense PK, exactly like every
   * other item query in this class.
   *
   * @param client the Prisma client, or an open transaction client when the
   *   caller already has one (`update()` re-derives inside its transaction so a
   *   failure rolls the amount edit back with it).
   */
  private async rebuildCategorySplits(
    client: Pick<PrismaClient, 'expenseCategorySplit' | 'expenseItem' | 'expense'>,
    expensePk: string,
    total: number,
  ): Promise<void> {
    const existing = await client.expenseCategorySplit.findMany({
      where: { expenseId: expensePk, isDeleted: false },
      select: { id: true, categoryId: true, amount: true },
    });
    // An expense that was never split has no invariant to defend — and must not
    // acquire one as a side effect of an unrelated edit.
    if (existing.length === 0) return;

    // Read here rather than take it from a caller: `total` is post-discount
    // while the stored line items are priced pre-discount, so re-deriving
    // without it would fail the tolerance gate and delete the split of every
    // receipt that carried a basket coupon — on an edit that had nothing to do
    // with its categories.
    const expense = await client.expense.findUnique({
      where: { id: expensePk },
      select: { discountAmount: true },
    });

    const items = await client.expenseItem.findMany({
      where: { expenseId: expensePk, isDeleted: false },
      orderBy: { sortOrder: 'asc' },
      select: {
        totalPrice: true,
        lineDiscount: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    });

    // Two kinds of split live in this table and they need opposite treatment.
    //
    // A split DERIVED from a receipt's line items is rebuilt from those items:
    // they are the ground truth for which money sits in which category, and if
    // they no longer reconcile with the new total, buildCategorySplits refuses
    // and the split is removed — better none than a wrong one.
    //
    // A split the user made BY HAND has no item categories behind it (a manual
    // split is created on an expense with no line items at all). There is
    // nothing to derive from, so rebuilding would delete the user's own work on
    // any amount edit. It is redistributed proportionally instead.
    const derivedFromItems = items.some((item) => !!item.categoryId);

    const splits = derivedFromItems
      ? buildCategorySplits({
          items: items.map((item, index) => ({
            index,
            amount: Number(item.totalPrice),
            lineDiscount: item.lineDiscount ? Number(item.lineDiscount) : undefined,
            categoryId: item.categoryId,
            categoryName: item.category?.name ?? null,
          })),
          total,
          discount: expense?.discountAmount != null ? Number(expense.discountAmount) : null,
        })
      : rescaleSplits(
          existing.map((split) => ({ categoryId: split.categoryId, amount: Number(split.amount) })),
          total,
        );

    await client.expenseCategorySplit.updateMany({
      where: { expenseId: expensePk, isDeleted: false },
      data: { isDeleted: true },
    });

    if (splits.length > 0) {
      await client.expenseCategorySplit.createMany({
        data: splits.map((split) => ({
          expenseId: expensePk,
          categoryId: split.categoryId,
          amount: split.amount,
          percentage: split.percentage,
        })),
      });
    }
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

      const expenseData = {
        accountId,
        userId,
        clientId: dto.localId,
        amount: dto.amount,
        discountAmount: dto.discountAmount,
        depositAmount: dto.depositAmount,
        tipAmount: dto.tipAmount,
        paymentMethod: dto.paymentMethod,
        paymentCard: dto.paymentCard,
        worthIt: dto.worthIt,
        isCleared: dto.isCleared,
        isPrivate: dto.isPrivate,
        privateUntil: privateUntilColumn(dto.isPrivate ? dto.privateUntil : undefined),
        currencyCode: dto.currencyCode,
        description: dto.description,
        notes: dto.notes,
        merchant: dto.merchant,
        categoryId: resolvedCategoryId,
        date: new Date(dto.date),
        time: dto.time,
        ...buildLocationColumns(dto.location),
        source,
        receiptImage,
        receiptMimeType,
        ...(dto.receiptFingerprint && { receiptFingerprint: dto.receiptFingerprint }),
        isRecurring: dto.isRecurring ?? false,
        recurringId: dto.recurringId,
        recurringPeriod: dto.recurringPeriod,
        isDebt: dto.isDebt ?? false,
        isDebtRepayment: dto.isDebtRepayment ?? false,
        debtContactName: dto.debtContactName,
        debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
        relatedDebtIncomeId: dto.relatedDebtIncomeId,
        paidByUserId: dto.paidByUserId ?? userId,
        // E2EE: pass through encrypted payload if provided
        ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
        ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
        ...(dto.externalRef !== undefined && { externalRef: dto.externalRef }),
        ...(options.createdByOAuthClientId && { createdByOAuthClientId: options.createdByOAuthClientId }),
      };

      const updateData = {
          amount: dto.amount,
          discountAmount: dto.discountAmount,
          depositAmount: dto.depositAmount,
        tipAmount: dto.tipAmount,
        paymentMethod: dto.paymentMethod,
        paymentCard: dto.paymentCard,
        worthIt: dto.worthIt,
        isCleared: dto.isCleared,
          isPrivate: dto.isPrivate,
          privateUntil: privateUntilColumn(dto.isPrivate === false ? null : dto.privateUntil),
          currencyCode: dto.currencyCode,
          description: dto.description,
          notes: dto.notes,
          merchant: dto.merchant,
          categoryId: resolvedCategoryId,
          date: new Date(dto.date),
          ...buildLocationColumns(dto.location),
          source,
          receiptImage,
          receiptMimeType,
          ...(dto.receiptFingerprint && { receiptFingerprint: dto.receiptFingerprint }),
          isDeleted: false,
          isRecurring: dto.isRecurring ?? false,
          recurringId: dto.recurringId,
          recurringPeriod: dto.recurringPeriod,
          isDebt: dto.isDebt ?? false,
          isDebtRepayment: dto.isDebtRepayment ?? false,
          debtContactName: dto.debtContactName,
          debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
          relatedDebtIncomeId: dto.relatedDebtIncomeId,
          paidByUserId: dto.paidByUserId ?? userId,
          ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
          ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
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
        await this.writeReceiptParts(tx, expense.id, extraParts ?? [], !isNew);
      }

      // An offline retry of a receipt resends its lines (ABA-749), and the first push
      // may have landed with only its response lost. On the update branch, lines are
      // written only when the row has none yet, so a retry never doubles them.
      const hasItems = !!dto.items && dto.items.length > 0;
      const itemsAlreadyStored =
        hasItems &&
        !isNew &&
        (await tx.expenseItem.count({ where: { expenseId: expense.id, isDeleted: false } })) > 0;

      if (dto.items && hasItems && !itemsAlreadyStored) {
        // Items address a category by the client's own local id — the same
        // reason dto.categoryId (above) and dto.splits[].categoryId (below) are
        // resolved before being written. resolveCategoryId always runs against
        // `this.prisma` (the outer, non-transactional client), never `tx`, so
        // this works the same whether or not the account has the category yet.
        //
        // Resolved once per DISTINCT value, sequentially — never a Promise.all
        // over the raw list. Receipt lines routinely repeat a category (that is
        // the whole point of grouping them), and resolveCategoryId AUTO-CREATES
        // a category when a name-style id matches nothing. Two lines carrying
        // the same not-yet-existing name would both miss the findFirst, both
        // create, and one would throw P2002 against
        // `@@unique([accountId, name, type])`. Inside this $transaction callback
        // that rejection aborts the whole create, so the user's receipt save
        // 500s — reachable whenever a local-only category is picked for two or
        // more lines in ItemCategorySheet. Deduplicating also removes N-1
        // redundant round-trips per receipt.
        const distinctItemCategoryIds = Array.from(
          new Set(dto.items.map((item) => item.categoryId).filter((c): c is string => !!c)),
        );
        const resolvedByRawId = new Map<string, string | null>();
        for (const rawCategoryId of distinctItemCategoryIds) {
          resolvedByRawId.set(rawCategoryId, await this.resolveCategoryId(rawCategoryId, accountId));
        }
        resolvedItemCategoryIds = dto.items.map((item) =>
          item.categoryId ? resolvedByRawId.get(item.categoryId) ?? null : null,
        );
        await tx.expenseItem.createMany({
          data: dto.items.map((item, index) => ({
            expenseId: expense.id,
            description: item.description,
            canonicalName: item.canonicalName ?? null,
            categoryId: resolvedItemCategoryIds[index],
            quantity: item.quantity ?? 1,
            unitPrice: item.unitPrice ?? 0,
            totalPrice: item.totalPrice,
            lineDiscount: item.lineDiscount ?? 0,
            sortOrder: item.sortOrder ?? index,
          })),
          skipDuplicates: true,
        });
      }

      // Create tag associations if provided (skip silently if tags don't exist on server yet)
      if (dto.tagIds && dto.tagIds.length > 0) {
        // Filter to only tags that exist on the server
        const existingTags = await tx.tag.findMany({
          where: { accountId, id: { in: dto.tagIds } }, // never another account's tag (ABA-809)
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
          await tx.projectExpense.upsert({
            where: { projectId_expenseId: { projectId: project.id, expenseId: expense.id } },
            create: { projectId: project.id, expenseId: expense.id },
            update: { isDeleted: false },
          });
        }
      }

      // Create category splits if provided (resolve categoryIds like the main expense category)
      if (dto.splits && dto.splits.length > 0) {
        const resolvedSplits = await Promise.all(
          dto.splits.map(async (split) => {
            const resolvedId = await this.resolveCategoryId(split.categoryId, accountId);
            return resolvedId ? { ...split, categoryId: resolvedId } : null;
          }),
        );
        const validSplits = resolvedSplits.filter((s): s is NonNullable<typeof s> => s !== null);
        if (validSplits.length > 0) {
          await tx.expenseCategorySplit.createMany({
            data: validSplits.map(split => ({
              expenseId: expense.id,
              categoryId: split.categoryId,
              amount: split.amount,
              percentage: split.percentage,
              notes: split.notes,
            })),
          });
        }
      }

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

      // Trip expense shares: always fully replace (delete+recreate), never partial-patch.
      // No-op for every non-trip expense — dto.shares is undefined/empty there.
      if (dto.shares && dto.shares.length > 0 && full) {
        const resolved = resolveShares(Number(full.amount), dto.splitType ?? 'equal', dto.shares);
        await tx.tripExpenseShare.deleteMany({ where: { expenseId: full.id } });
        await tx.tripExpenseShare.createMany({
          data: resolved.map((r) => ({
            expenseId: full.id,
            userId: r.userId,
            shareType: dto.splitType ?? 'equal',
            shareAmount: r.shareAmount,
          })),
        });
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
      if (!mirrorOwned && dto.amount !== undefined && Number(dto.amount) !== Number(expense.amount)) {
        await this.rebuildCategorySplits(tx, expense.id, Number(dto.amount));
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
            where: { accountId, id: { in: dto.tagIds } }, // never another account's tag (ABA-809)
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

      // Trip expense shares: always fully replace (delete+recreate) on edit — never
      // partially patched. No-op for every non-trip expense — dto.shares is undefined there.
      if (dto.shares && dto.shares.length > 0) {
        const resolved = resolveShares(
          Number(dto.amount ?? expense.amount),
          dto.splitType ?? 'equal',
          dto.shares,
        );
        await tx.tripExpenseShare.deleteMany({ where: { expenseId: expense.id } });
        await tx.tripExpenseShare.createMany({
          data: resolved.map((r) => ({
            expenseId: expense.id,
            userId: r.userId,
            shareType: dto.splitType ?? 'equal',
            shareAmount: r.shareAmount,
          })),
        });
      }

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
      // A learned rule is an account-wide list of merchant names.
      if (!willBePrivate && updated?.merchant && dto.categoryId !== undefined && resolvedCategoryId) {
        const merchantNormalized = updated.merchant.trim().toLowerCase();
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

  async getByClientId(accountId: string, clientId: string) {
    return this.prisma.expense.findUnique({
      where: { accountId_clientId: { accountId, clientId } },
      select: EXPENSE_NO_BLOB,
    });
  }

  // ---- Expense Items CRUD ----

  /**
   * Resolve an expense addressed by either its server PK or its `clientId`
   * (mobile addresses every row by its LOCAL id) down to the server PK, while
   * enforcing account ownership. `expense_items.expenseId` is an FK to
   * `expenses.id`, so item queries MUST use the resolved PK — passing the raw
   * route param silently returns nothing for every app-created expense.
   * Mirrors the `OR:[{id},{clientId}]` lookup in `getReceiptImage`.
   *
   * Also returns `amount`, which every item write needs afterwards as the total
   * to re-derive the category split against (see `rebuildCategorySplits`).
   */
  private async resolveExpenseRow(
    accountId: string,
    id: string,
  ): Promise<{ id: string; amount: unknown; source: string | null }> {
    const expense = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id }, { clientId: id }],
      },
      select: { id: true, amount: true, source: true, isPrivate: true, userId: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    assertNotOthersPrivate(expense);
    return expense;
  }

  /**
   * ABA-886: a hand-edited receipt line may carry the expense's new total. Writes it
   * (skipping a budget-mirror row, whose amount follows its group, as `update()` does)
   * and returns the total the split must be rebuilt against.
   */
  private async applyItemEditAmount(
    tx: PrismaClient,
    row: { id: string; amount: unknown; source: string | null },
    expenseAmount: number | undefined,
  ): Promise<{ total: number; changed: boolean }> {
    const current = Number(row.amount);
    if (expenseAmount === undefined || row.source === 'group' || expenseAmount === current) {
      return { total: current, changed: false };
    }
    await tx.expense.update({
      where: { id: row.id },
      select: { id: true },
      data: { amount: expenseAmount, syncVersion: { increment: 1 } },
    });
    return { total: expenseAmount, changed: true };
  }

  /**
   * A line's own discount is part of the receipt discount (ABA-986:
   * Σ lineDiscount ≤ discountAmount). A hand-set line discount first MOVES money
   * the receipt discount already holds onto the line — the usual case, a scan that
   * left a "Rabat" on the basket — and only the part above it is new money off,
   * which raises the receipt discount (the app lowers the total by the same
   * excess). It is never LOWERED: the receipt discount is read from the receipt's
   * footer, and a deleted line — a misread, or the delete-then-add of
   * re-extracting the items — does not change what the footer says. An encrypted
   * row's discount is not readable here and is left alone.
   */
  private async applyItemDiscountChange(tx: PrismaClient, expensePk: string): Promise<boolean> {
    const expense = await tx.expense.findUnique({
      where: { id: expensePk },
      select: { discountAmount: true, encryptedPayload: true },
    });
    if (!expense || expense.encryptedPayload) return false;
    const currentCents = Math.round(Number(expense.discountAmount ?? 0) * 100);
    const lines: Array<{ lineDiscount: unknown }> = await tx.expenseItem.findMany({
      where: { expenseId: expensePk, isDeleted: false },
      select: { lineDiscount: true },
    });
    const linesCents = lines.reduce((sum, l) => sum + Math.max(0, Math.round(Number(l.lineDiscount ?? 0) * 100)), 0);
    if (linesCents <= currentCents) return false;
    const nextCents = linesCents;
    await tx.expense.update({
      where: { id: expensePk },
      select: { id: true },
      data: { discountAmount: nextCents > 0 ? nextCents / 100 : null, syncVersion: { increment: 1 } },
    });
    return true;
  }

  /** The amount moved with a line: same follow-ups as an amount edit through `update()`. */
  private afterItemAmountChange(accountId: string, changed: boolean): void {
    if (!changed) return;
    this.invalidateChatCache(accountId).catch(logFireAndForget(this.logger, 'ExpensesService.invalidateChatCache'));
  }

  async getItems(accountId: string, expenseId: string) {
    const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
    return this.prisma.expenseItem.findMany({
      where: { expenseId: expensePk, isDeleted: false },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async createItem(accountId: string, expenseId: string, dto: CreateExpenseItemDto) {
    const row = await this.resolveExpenseRow(accountId, expenseId);
    const expensePk = row.id;
    const { created, changed } = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const created = await tx.expenseItem.create({
        data: {
          expenseId: expensePk,
          description: dto.description,
          quantity: dto.quantity ?? 1,
          unitPrice: dto.unitPrice ?? 0,
          totalPrice: dto.totalPrice,
          lineDiscount: dto.lineDiscount ?? 0,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
      const { total, changed } = await this.applyItemEditAmount(tx, row, dto.expenseAmount);
      const discountChanged = dto.lineDiscount ? await this.applyItemDiscountChange(tx, expensePk) : false;
      // A new line moves Σitems, so it moves both the tolerance gate and the group
      // sums the split was derived from.
      await this.rebuildCategorySplits(tx, expensePk, total);
      return { created, changed: changed || discountChanged };
    });
    // Only a child row changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
    await touchExpenses(this.prisma, accountId, { id: expensePk });
    this.afterItemAmountChange(accountId, changed);
    return created;
  }

  async updateItem(accountId: string, expenseId: string, itemId: string, dto: UpdateExpenseItemDto) {
    const row = await this.resolveExpenseRow(accountId, expenseId);
    const expensePk = row.id;
    const item = await this.prisma.expenseItem.findFirst({
      where: { id: itemId, expenseId: expensePk, isDeleted: false },
    });
    if (!item) throw new NotFoundException('Expense item not found');

    const { updated, changed } = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const updated = await tx.expenseItem.update({
        where: { id: itemId },
        data: {
          description: dto.description,
          quantity: dto.quantity,
          unitPrice: dto.unitPrice,
          totalPrice: dto.totalPrice,
          lineDiscount: dto.lineDiscount,
          sortOrder: dto.sortOrder,
          syncVersion: { increment: 1 },
        },
      });
      const { total, changed } = await this.applyItemEditAmount(tx, row, dto.expenseAmount);
      const discountChanged =
        dto.lineDiscount === undefined ? false : await this.applyItemDiscountChange(tx, expensePk);
      // Editing a line price moves money out from under the split just as an
      // amount edit does — same rule, same re-derivation.
      await this.rebuildCategorySplits(tx, expensePk, total);
      return { updated, changed: changed || discountChanged };
    });
    await touchExpenses(this.prisma, accountId, { id: expensePk });
    this.afterItemAmountChange(accountId, changed);
    return updated;
  }

  async removeItem(accountId: string, expenseId: string, itemId: string, expenseAmount?: number) {
    const row = await this.resolveExpenseRow(accountId, expenseId);
    const expensePk = row.id;
    const item = await this.prisma.expenseItem.findFirst({
      where: { id: itemId, expenseId: expensePk, isDeleted: false },
    });
    if (!item) throw new NotFoundException('Expense item not found');

    const changed = await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expenseItem.update({
        where: { id: itemId },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      });
      const { total, changed } = await this.applyItemEditAmount(tx, row, expenseAmount);
      await this.rebuildCategorySplits(tx, expensePk, total);
      return changed;
    });
    await touchExpenses(this.prisma, accountId, { id: expensePk });
    this.afterItemAmountChange(accountId, changed);
    return { success: true };
  }

  // ---- Receipt vault ----

  /**
   * Light metadata for every expense that has a stored receipt image. Never selects the
   * image bytes (the client fetches a thumbnail on demand). E2EE rows carry no readable
   * merchant/amount, so any text or amount filter excludes them.
   */
  async listReceipts(accountId: string, filters: ReceiptVaultFiltersDto) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 30;
    const where = buildReceiptVaultWhere(accountId, filters);

    const [rows, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        select: {
          id: true,
          clientId: true,
          merchant: true,
          description: true,
          amount: true,
          currencyCode: true,
          date: true,
          encryptedPayload: true,
          receiptMimeType: true,
        },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      data: rows.map((r) => ({
        id: r.id,
        clientId: r.clientId,
        merchant: r.merchant,
        description: r.description,
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        date: r.date,
        encrypted: !!r.encryptedPayload,
        isPdf: r.receiptMimeType === 'application/pdf',
      })),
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

  /**
   * The merchants the receipt vault can be filtered by: every readable merchant on an expense
   * with a stored receipt, most receipts first. Spellings that differ only in case are one
   * entry (the commonest spelling wins), matching the vault's case-insensitive filter.
   */
  async listReceiptMerchants(accountId: string): Promise<Array<{ name: string; count: number }>> {
    const groups = await this.prisma.expense.groupBy({
      by: ['merchant'],
      where: { accountId, isDeleted: false, receiptImage: { not: null }, encryptedPayload: null, merchant: { not: null } },
      _count: { _all: true },
    });
    const byKey = new Map<string, { name: string; count: number; best: number }>();
    for (const g of groups) {
      const name = (g.merchant ?? '').trim();
      if (!name) continue;
      const n = g._count._all;
      const key = name.toLowerCase();
      const cur = byKey.get(key);
      if (!cur) byKey.set(key, { name, count: n, best: n });
      else {
        cur.count += n;
        if (n > cur.best) { cur.name = name; cur.best = n; }
      }
    }
    return [...byKey.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 300)
      .map(({ name, count }) => ({ name, count }));
  }

  // ---- Receipt Image ----

  async getReceiptImage(accountId: string, expenseId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id: expenseId }, { clientId: expenseId }],
      },
      select: { receiptImage: true, receiptMimeType: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    if (!expense.receiptImage) throw new NotFoundException('No receipt image found');
    return {
      imageBase64: expense.receiptImage.toString('base64'),
      mimeType: expense.receiptMimeType || 'image/jpeg',
    };
  }

  /**
   * Replaces part 1 only. A new receipt image starts a new receipt, so the old
   * parts 2..N are deleted with it (long-receipt spec, decision 1) — a client
   * saving a multi-part receipt uses `saveReceiptParts`.
   */
  async saveReceiptImage(
    accountId: string,
    expenseId: string,
    imageBase64: string,
    mimeType?: string,
  ) {
    const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
    const imageBuffer = Buffer.from(imageBase64, 'base64');

    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expense.update({
        where: { id: expensePk },
        select: { id: true },
        data: {
          receiptImage: imageBuffer,
          receiptMimeType: mimeType ?? 'image/jpeg',
          syncVersion: { increment: 1 },
        },
      });
      await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
    });
    return { success: true };
  }

  /** Deletes the receipt — part 1 and every further part — in one transaction. */
  async deleteReceiptImage(accountId: string, expenseId: string) {
    const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expense.update({
        where: { id: expensePk },
        select: { id: true },
        data: {
          receiptImage: null,
          receiptMimeType: null,
          syncVersion: { increment: 1 },
        },
      });
      await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
    });
    return { success: true };
  }

  // ---- Receipt parts (a long receipt photographed in several parts) ----

  /**
   * Every part of the receipt, top to bottom: index 1 is `Expense.receiptImage`,
   * 2..N come from `expense_receipt_parts`. `[]` when the expense has no receipt.
   * Never used by list queries — the bytes are loaded for this one expense only.
   */
  async getReceiptParts(
    accountId: string,
    expenseId: string,
    from?: number,
  ): Promise<Array<{ index: number; imageBase64: string; mimeType: string }>> {
    if (from !== undefined && from >= 2) {
      // Parts-only read: never loads `receiptImage`, so a single-photo receipt
      // costs one tiny query and no bytes. Same account scoping as below.
      const row = await this.prisma.expense.findFirst({
        where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
        select: {
          id: true,
          receiptParts: {
            where: { index: { gte: from } },
            select: { index: true, image: true, mimeType: true },
            orderBy: { index: 'asc' },
          },
        },
      });
      if (!row) throw new NotFoundException('Expense not found');
      return row.receiptParts.map((p) => ({
        index: p.index,
        imageBase64: Buffer.from(p.image).toString('base64'),
        mimeType: p.mimeType,
      }));
    }
    const expense = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
      select: {
        id: true,
        receiptImage: true,
        receiptMimeType: true,
        receiptParts: { select: { index: true, image: true, mimeType: true }, orderBy: { index: 'asc' } },
      },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    if (!expense.receiptImage) return [];
    return [
      {
        index: 1,
        imageBase64: Buffer.from(expense.receiptImage).toString('base64'),
        mimeType: expense.receiptMimeType || 'image/jpeg',
      },
      ...expense.receiptParts.map((p) => ({
        index: p.index,
        imageBase64: Buffer.from(p.image).toString('base64'),
        mimeType: p.mimeType,
      })),
    ];
  }

  /**
   * Replaces the whole receipt with `parts` (1–4, top to bottom) in one
   * transaction: part 1 onto `Expense.receiptImage`, 2..N into
   * `expense_receipt_parts`. A reader never sees a half-written receipt.
   */
  async saveReceiptParts(accountId: string, expenseId: string, parts: ReceiptImagePart[]) {
    const decoded = decodeReceiptParts(parts, 1, RECEIPT_PARTS_MAX_TOTAL);
    const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
    const [first, ...rest] = decoded;
    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expense.update({
        where: { id: expensePk },
        select: { id: true },
        data: { receiptImage: first.image, receiptMimeType: first.mimeType, syncVersion: { increment: 1 } },
      });
      await this.writeReceiptParts(tx, expensePk, rest, true);
    });
    return { success: true };
  }

  /** Parts 2..N of `expensePk`, replacing what is stored. Runs inside the caller's transaction. */
  private async writeReceiptParts(
    tx: PrismaClient,
    expensePk: string,
    extra: StoredReceiptPart[],
    clearExisting: boolean,
  ): Promise<void> {
    if (clearExisting || extra.length > 0) {
      await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
    }
    if (extra.length === 0) return;
    await tx.expenseReceiptPart.createMany({
      data: extra.map((p, i) => ({ expenseId: expensePk, index: i + 2, image: p.image, mimeType: p.mimeType })),
    });
  }

  // ---- Category Splits ----

  async setSplits(
    accountId: string,
    expenseId: string,
    splits: Array<{ categoryId: string; amount: number; percentage: number; notes?: string }>,
  ) {
    const expense = await this.prisma.expense.findFirst({
      where: { id: expenseId, accountId, isDeleted: false },
      select: { id: true, isPrivate: true, userId: true },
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

    return this.prisma.$transaction(async (tx: PrismaClient) => {
      // Soft-delete existing splits
      await tx.expenseCategorySplit.updateMany({
        where: { expenseId, isDeleted: false },
        data: { isDeleted: true },
      });

      // Create new splits
      await tx.expenseCategorySplit.createMany({
        data: splits.map((split, i) => ({
          expenseId,
          categoryId: resolvedCategoryIds[i],
          amount: split.amount,
          percentage: split.percentage,
          notes: split.notes,
        })),
      });

      // Only child rows changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
      await touchExpenses(tx, accountId, { id: expense.id });

      const result = await tx.expense.findUnique({
        where: { id: expenseId },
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

  async removeSplits(accountId: string, expenseId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id: expenseId, accountId, isDeleted: false },
      select: { id: true, isPrivate: true, userId: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    assertNotOthersPrivate(expense);

    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expenseCategorySplit.updateMany({
        where: { expenseId, isDeleted: false },
        data: { isDeleted: true },
      });
      await touchExpenses(tx, accountId, { id: expense.id });
    });

    return { success: true };
  }
}
