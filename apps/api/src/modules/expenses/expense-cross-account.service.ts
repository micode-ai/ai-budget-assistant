import { Injectable, Logger, NotFoundException, BadRequestException, ConflictException, ForbiddenException, Optional } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { runExternalRefLookup } from '../../common/privacy/privacy-context';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MergeExpensesDto, MoveExpenseDto } from './dto';
import { invalidateExpenseChatCache } from './expense-cache.util';
import { ProductRulesService } from '../merchant-rules/product-rules.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { assertNotOthersPrivate } from './expense-privacy.util';

/**
 * Self-contained, already-tested behaviors that don't participate in the
 * create/update fire-and-forget hook chain: merging two expenses into one,
 * and moving an expense across the account boundary. Extracted out of
 * ExpensesService (see docs/tech-debt/expenses-service-god-file.md) — both
 * only ever needed PrismaService, AnomalyService, and CacheService.
 */
@Injectable()
export class ExpenseCrossAccountService {
  private readonly logger = new Logger(ExpenseCrossAccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anomalyService: AnomalyService,
    private readonly cacheService: CacheService,
    @Optional() private readonly productRules?: ProductRulesService,
  ) {}

  /**
   * Tier 2 — user-confirmed cross-currency merge.
   * Resolves both keepId and mergeId via OR:[{id},{clientId}] (mirrors bulkUpdate),
   * gap-fills survivor fields from the merged row, unions tags, carries over the
   * project association, then soft-deletes the secondary and bumps both syncVersions
   * so the standard pull-merge propagates the change to all devices.
   * Currency of the survivor is whatever the caller picked via keepId — no FX conversion.
   */
  async mergeExpenses(accountId: string, _userId: string, dto: MergeExpensesDto): Promise<{ keptId: string; mergedId: string }> {
    const { keepId, mergeId, fieldChoices } = dto;
    if (keepId === mergeId) {
      throw new BadRequestException('keepId and mergeId must be different');
    }

    const result = await this.prisma.$transaction(async (tx: any) => {
      // Resolve both ids by server PK or clientId, scoped to this account.
      const [keepRow, mergeRow] = await Promise.all([
        tx.expense.findFirst({
          where: { accountId, isDeleted: false, OR: [{ id: keepId }, { clientId: keepId }] },
          include: {
            items: { where: { isDeleted: false }, select: { id: true } },
            expenseTags: { where: { isDeleted: false }, select: { tagId: true } },
            projectExpenses: { where: { isDeleted: false }, select: { projectId: true } },
          },
        }),
        tx.expense.findFirst({
          where: { accountId, isDeleted: false, OR: [{ id: mergeId }, { clientId: mergeId }] },
          include: {
            items: { where: { isDeleted: false }, select: { id: true } },
            expenseTags: { where: { isDeleted: false }, select: { tagId: true } },
            projectExpenses: { where: { isDeleted: false }, select: { projectId: true } },
          },
        }),
      ]);

      if (!keepRow) throw new NotFoundException(`Expense to keep not found: ${keepId}`);
      if (!mergeRow) throw new NotFoundException(`Expense to merge not found: ${mergeId}`);

      // Folding a private row into a visible one would publish it.
      if (keepRow.isPrivate || mergeRow.isPrivate) {
        throw new BadRequestException({ code: 'EXPENSE_PRIVATE', message: 'A private expense cannot be merged' });
      }

      // Extra safety: both must be in this account (the query already scopes by accountId,
      // but be explicit so a crafted mergeId from another account is rejected loudly).
      if (keepRow.accountId !== accountId || mergeRow.accountId !== accountId) {
        throw new NotFoundException('One or both expenses do not belong to this account');
      }

      const now = new Date();

      // Gap-fill: carry over fields from the merged row if the survivor lacks them
      // (or if the caller explicitly forced the field via fieldChoices).
      const carriedFields: Record<string, any> = {};
      if ((fieldChoices?.merchant === true || !keepRow.merchant) && mergeRow.merchant) {
        carriedFields.merchant = mergeRow.merchant;
      }
      if ((fieldChoices?.notes === true || !keepRow.notes) && mergeRow.notes) {
        carriedFields.notes = mergeRow.notes;
      }
      if ((fieldChoices?.categoryId === true || !keepRow.categoryId) && mergeRow.categoryId) {
        carriedFields.categoryId = mergeRow.categoryId;
      }
      if ((fieldChoices?.receiptImage === true || !keepRow.receiptImage) && mergeRow.receiptImage) {
        carriedFields.receiptImage = mergeRow.receiptImage;
        carriedFields.receiptMimeType = mergeRow.receiptMimeType;
        // A long receipt's parts 2..N belong to its part 1: they come along, and
        // the survivor's own parts (of the receipt being replaced) go.
        await tx.expenseReceiptPart.deleteMany({ where: { expenseId: keepRow.id } });
        await tx.expenseReceiptPart.updateMany({
          where: { expenseId: mergeRow.id },
          data: { expenseId: keepRow.id },
        });
      }

      // Tags: union — upsert every tag from the merged row onto the survivor.
      const existingTagIds = new Set(keepRow.expenseTags.map((et: any) => et.tagId));
      for (const et of mergeRow.expenseTags) {
        if (!existingTagIds.has(et.tagId)) {
          await tx.expenseTag.upsert({
            where: { expenseId_tagId: { expenseId: keepRow.id, tagId: et.tagId } },
            create: { expenseId: keepRow.id, tagId: et.tagId },
            update: {},
          });
        }
      }

      // Project carry-over: upsert the merge row's project association onto the survivor
      // (only if the survivor doesn't already have a project association, or fieldChoices forces).
      const keepHasProject = keepRow.projectExpenses.length > 0;
      if ((fieldChoices?.projectId === true || !keepHasProject) && mergeRow.projectExpenses.length > 0) {
        // An expense is in one project: the replaced link goes, as in ExpensesService.update.
        await tx.projectExpense.updateMany({
          where: {
            expenseId: keepRow.id,
            isDeleted: false,
            projectId: { notIn: mergeRow.projectExpenses.map((pe: any) => pe.projectId) },
          },
          data: { isDeleted: true },
        });
        for (const pe of mergeRow.projectExpenses) {
          await tx.projectExpense.upsert({
            where: { projectId_expenseId: { projectId: pe.projectId, expenseId: keepRow.id } },
            create: { projectId: pe.projectId, expenseId: keepRow.id },
            update: { isDeleted: false },
          });
        }
      }

      // Line items: when the merged row is the one carrying the receipt's
      // positions (e.g. the survivor is an auto-captured/imported stub and the
      // merged row is a scanned receipt) and the survivor has none, re-point
      // them at the survivor so the merged record keeps the itemized receipt.
      if (keepRow.items.length === 0 && mergeRow.items.length > 0) {
        await tx.expenseItem.updateMany({
          where: { id: { in: mergeRow.items.map((it: any) => it.id) } },
          data: { expenseId: keepRow.id, syncVersion: { increment: 1 } },
        });
      }

      // Attached files follow the survivor, even past the per-expense limit: left on the deleted row
      // nobody could open them again.
      await tx.expenseDocument.updateMany({
        where: { expenseId: mergeRow.id },
        data: { expenseId: keepRow.id },
      });

      // Soft-delete the secondary row and bump its syncVersion.
      await tx.expense.update({
        where: { id: mergeRow.id },
        select: { id: true },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      });

      // Enrich the survivor with any carried fields and bump its syncVersion.
      await tx.expense.update({
        where: { id: keepRow.id },
        select: { id: true },
        data: { ...carriedFields, syncVersion: { increment: 1 }, updatedAt: now },
      });

      // An instalment payment booked as the folded row now lives on the survivor. Left behind it would
      // read "expense deleted" and offer to reopen a payment whose money is still recorded.
      await tx.installmentPayment.updateMany({
        where: { accountId, expenseId: mergeRow.id },
        data: { expenseId: keepRow.id },
      });

      return { keptId: keepRow.id, mergedId: mergeRow.id };
    });

    await invalidateExpenseChatCache(this.cacheService, accountId);
    // The merged (soft-deleted) row is what the possible_merge / duplicate_charge
    // alert points at — dismiss it so a resolved pair leaves no dead alert behind.
    void this.anomalyService.dismissForExpense(accountId, result.mergedId);
    return result;
  }

  /**
   * Move an expense from one account to another.
   *
   * `sourceAccountId` comes from the X-Account-Id context (the caller is already
   * confirmed a non-viewer member of it by AccountContextGuard + ViewerBlockGuard).
   * The caller must ALSO be a non-viewer member of the target account.
   *
   * Account-scoped associations do not travel across the boundary:
   *  - category is remapped by (case-insensitive) name into the target account, else cleared
   *  - tags, project links and category splits reference source-account rows → soft-deleted
   *  - trip expense shares reference source-account members → deleted
   * Amount / currency / description / merchant / notes / date / items / receipt travel with it
   * (the receipt's parts 2..N too: they hang off this same row, which is updated in place).
   *
   * E2EE expenses are rejected: their encryptedPayload is sealed with the source
   * account's key and would be undecryptable under the target account.
   */
  async moveToAccount(
    sourceAccountId: string,
    userId: string,
    id: string,
    dto: MoveExpenseDto,
  ): Promise<{ id: string; accountId: string; categoryId: string | null }> {
    const targetAccountId = dto.targetAccountId;
    if (targetAccountId === sourceAccountId) {
      throw new BadRequestException('Target account must differ from the current account');
    }

    // Resolve the expense within the source account (by server PK or clientId).
    const expense = await this.prisma.expense.findFirst({
      where: { accountId: sourceAccountId, isDeleted: false, OR: [{ id }, { clientId: id }] },
      select: { id: true, clientId: true, externalRef: true, categoryId: true, encryptedPayload: true, source: true, isPrivate: true, userId: true, groupCashLink: { select: { id: true } } },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    assertNotOthersPrivate(expense);

    // ABA-660: a budget-mirror share row lives in the account the mirror writes to, and a linked
    // group cash leg is excluded there because of that link; moving either would break both books.
    if (expense.source === 'group' || expense.groupCashLink) {
      throw new BadRequestException({ code: 'EXPENSE_LINKED', message: 'This expense is tied to a group and cannot be moved' });
    }

    if (expense.encryptedPayload != null) {
      throw new BadRequestException('Encrypted expenses cannot be moved between accounts');
    }

    // The caller must be a non-viewer member of the target account.
    const membership = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId: targetAccountId, userId } },
      select: { role: true, account: { select: { deletedAt: true, archivedAt: true } } },
    });
    if (!membership || membership.account?.deletedAt) {
      throw new ForbiddenException('Not a member of the target account');
    }
    if (membership.account?.archivedAt) {
      throw new ForbiddenException({ code: 'ACCOUNT_ARCHIVED', message: 'This account is archived' });
    }
    if (membership.role === 'viewer') {
      throw new ForbiddenException('You have view-only access to the target account');
    }

    // externalRef is unique per account (@@unique([accountId, externalRef])) and names ONE bank
    // transaction (an import row, a captured push). The target already holding it means the
    // same charge is booked there — moving would make it a duplicate, and the update itself
    // failed with an unhandled P2002 (a 500). Refuse with a code the app can explain.
    // A SOFT-DELETED twin still holds the ref (the unique index spans deleted rows): the user
    // removed that copy, so the move goes ahead and ours drops the ref, which the deleted twin
    // still occupies in the target.
    let dropExternalRef = false;
    if (expense.externalRef) {
      const { externalRef } = expense;
      const sameCharge = await runExternalRefLookup(() =>
        this.prisma.expense.findFirst({
          where: { accountId: targetAccountId, externalRef, id: { not: expense.id } },
          select: { id: true, isDeleted: true },
        }),
      );
      if (sameCharge?.isDeleted) dropExternalRef = true;
      else if (sameCharge) {
        throw new ConflictException({
          code: 'EXPENSE_ALREADY_IN_TARGET',
          message: 'This transaction is already recorded in the target account',
        });
      }
    }

    // Remap the category by name into the target account (else clear it).
    const remappedCategoryId = expense.categoryId
      ? await this.remapCategory(expense.categoryId, targetAccountId)
      : null;

    // Line items carry their own categoryId, which still points at the SOURCE
    // account's categories. Snapshot them BEFORE the move (the rule-unlearning
    // below needs the source category ids) and remap each distinct category.
    const items = await this.prisma.expenseItem.findMany({
      where: { expenseId: expense.id, isDeleted: false, categoryId: { not: null } },
      select: { description: true, canonicalName: true, categoryId: true },
    });
    const sourceRules = items
      .map((i) => ({
        ruleKey: (i.description?.trim() || i.canonicalName?.trim() || '') as string,
        categoryId: i.categoryId as string,
      }))
      .filter((r) => r.ruleKey);
    const itemCategoryMap = new Map<string, string | null>();
    for (const sourceId of new Set(items.map((i) => i.categoryId as string))) {
      itemCategoryMap.set(sourceId, await this.remapCategory(sourceId, targetAccountId));
    }

    // A clientId is unique per account — if the target already holds a row with the
    // same clientId, replace ours with a fresh id to avoid the @@unique([accountId,
    // clientId]) collision. clientId is a required (non-nullable) column, so it MUST
    // NOT be nulled here (that throws PrismaClientValidationError).
    let keepClientId = true;
    if (expense.clientId) {
      const clash = await this.prisma.expense.findFirst({
        where: { accountId: targetAccountId, clientId: expense.clientId, id: { not: expense.id } },
        select: { id: true },
      });
      if (clash) keepClientId = false;
    }

    await this.prisma.$transaction(async (tx: PrismaClient) => {
      // Drop account-scoped associations that don't belong in the target account.
      await tx.expenseTag.updateMany({
        where: { expenseId: expense.id, isDeleted: false },
        data: { isDeleted: true },
      });
      await tx.projectExpense.updateMany({
        where: { expenseId: expense.id, isDeleted: false },
        data: { isDeleted: true },
      });
      await tx.expenseCategorySplit.updateMany({
        where: { expenseId: expense.id, isDeleted: false },
        data: { isDeleted: true },
      });
      await tx.tripExpenseShare.deleteMany({ where: { expenseId: expense.id } });
      // Child costs: children are account-scoped, so both attribution modes would
      // point at the SOURCE account's children — drop whole-expense links and line childIds.
      await tx.expenseChild.updateMany({
        where: { expenseId: expense.id, isDeleted: false },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      });
      await tx.expenseItem.updateMany({
        where: { expenseId: expense.id, childId: { not: null } },
        data: { childId: null, syncVersion: { increment: 1 } },
      });
      for (const [sourceId, targetId] of itemCategoryMap) {
        await tx.expenseItem.updateMany({
          where: { expenseId: expense.id, isDeleted: false, categoryId: sourceId },
          data: { categoryId: targetId, syncVersion: { increment: 1 } },
        });
      }

      const moveData: Record<string, any> = {
        accountId: targetAccountId,
        categoryId: remappedCategoryId,
        syncVersion: { increment: 1 },
      };
      if (!keepClientId) moveData.clientId = randomUUID();
      if (dropExternalRef) moveData.externalRef = null;

      await tx.expense.update({ where: { id: expense.id }, data: moveData, select: { id: true } });
    });

    // Both accounts' cached chat/tool results and UserContext are now stale.
    await Promise.all([
      invalidateExpenseChatCache(this.cacheService, sourceAccountId),
      invalidateExpenseChatCache(this.cacheService, targetAccountId),
    ]);
    // Any anomaly alert deep-linking to this expense in the source account is stale.
    void this.anomalyService.dismissForExpense(sourceAccountId, expense.id);
    // Moving the expense out says it never belonged here, so the product rules
    // its save taught the SOURCE account are unlearned (ABA-602).
    void this.forgetSourceRules(sourceAccountId, sourceRules).catch(
      logFireAndForget(this.logger, 'ExpenseCrossAccountService.forgetSourceRules'),
    );

    return { id: expense.id, accountId: targetAccountId, categoryId: remappedCategoryId };
  }

  /** Case-insensitive name match of a source-account category inside the target account, else null. */
  private async remapCategory(sourceCategoryId: string, targetAccountId: string): Promise<string | null> {
    const source = await this.prisma.category.findUnique({
      where: { id: sourceCategoryId },
      select: { name: true },
    });
    if (!source?.name) return null;
    const match = await this.prisma.category.findFirst({
      where: {
        accountId: targetAccountId,
        isDeleted: false,
        name: { equals: source.name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    return match?.id ?? null;
  }

  private async forgetSourceRules(
    sourceAccountId: string,
    rules: { ruleKey: string; categoryId: string }[],
  ): Promise<void> {
    if (!this.productRules) return;
    // Same key the save-time learner used: printed line first (computed pre-move).
    if (rules.length > 0) await this.productRules.forgetRules(sourceAccountId, rules);
  }
}
