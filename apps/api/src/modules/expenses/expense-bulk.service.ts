import { visibleExpenseWhere } from '../../common/privacy/privacy-context';
import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { BulkUpdateExpensesDto } from './dto';
import { invalidateExpenseChatCache } from './expense-cache.util';
import { resolveExpenseCategoryId } from './expense-category-resolver.util';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { applyChildCategoryRules } from '../children/child-category-rules.util';
import { applyVehicleCategoryRules } from '../vehicles/vehicle-cost-rules.util';
import { applyPetCategoryRules } from '../pets/pet-cost-rules.util';

/**
 * Bulk expense mutations (multi-select category/tag/project/delete from the mobile
 * expenses tab). Extracted out of ExpensesService (see
 * docs/tech-debt/expenses-service-god-file.md) — bulkUpdate never needed any
 * of the create/update fire-and-forget hooks (anomaly, family-feed, etc.),
 * only PrismaService and cache invalidation.
 */
@Injectable()
export class ExpenseBulkService {
  private readonly logger = new Logger(ExpenseBulkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    // Optional so the many two-argument test constructions keep compiling;
    // ExpensesModule imports MerchantRulesModule, so Nest always supplies it.
    @Optional() private readonly merchantRules?: MerchantRulesService,
  ) {}

  /** Marks every live, non-planned expense dated on or before `through` as (un)checked. */
  /**
   * Ticks (or unticks) exactly the given rows. The ids come from the device, so each may be a
   * server PK or a local clientId — resolved like `bulkUpdate`. Rows not on the server yet are
   * simply not found here; their own create push carries `isCleared`.
   */
  async markCleared(accountId: string, ids: string[], cleared: boolean): Promise<{ updated: number }> {
    if (ids.length === 0) return { updated: 0 };
    const res = await this.prisma.expense.updateMany({
      where: {
        accountId,
        isDeleted: false,
        isPlanned: false,
        isCleared: !cleared,
        OR: [{ id: { in: ids } }, { clientId: { in: ids } }],
      },
      data: { isCleared: cleared, updatedAt: new Date(), syncVersion: { increment: 1 } },
    });
    return { updated: res.count };
  }

  /**
   * `complete` is false when a category or tag was not known here and was left out. The device then
   * keeps its rows queued, and the resend (which also carries the names) finishes the job.
   */
  async bulkUpdate(accountId: string, dto: BulkUpdateExpensesDto): Promise<{ updated: number; complete: boolean }> {
    const { ids, categoryId, tagIds, projectId, isDeleted } = dto;

    // IDs from the mobile client may be server PKs OR local clientIds (offline-first).
    // Resolve against both — mirrors findOne()'s `OR: [{ id }, { clientId: id }]`.
    // Matching only on `id` silently no-ops bulk delete/update for every synced expense.
    const owned = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id: { in: ids } }, { clientId: { in: ids } }],
        ...visibleExpenseWhere(),
      },
      select: { id: true, merchant: true, isPrivate: true },
    });
    const ownedIds = owned.map((e) => e.id);
    if (ownedIds.length === 0) return { updated: 0, complete: false };

    // Resolved before any write, so an unknown project applies nothing at all.
    // `undefined` = leave the links alone, `null` = remove from the project.
    let targetProjectId: string | null | undefined;
    if (!isDeleted && projectId !== undefined) {
      if (projectId === null) {
        targetProjectId = null;
      } else {
        const project = await this.prisma.project.findFirst({
          where: { accountId, isDeleted: false, OR: [{ id: projectId }, { clientId: projectId }] },
          select: { id: true },
        });
        if (!project) throw new NotFoundException('Project not found');
        targetProjectId = project.id;
      }
    }

    const now = new Date();
    const updateData: Record<string, any> = { updatedAt: now };
    let complete = true;

    if (isDeleted === true) {
      updateData.isDeleted = true;
    } else {
      if (categoryId !== undefined) {
        if (categoryId === null) {
          updateData.categoryId = null;
        } else {
          const resolved = await resolveExpenseCategoryId(this.prisma, categoryId, accountId);
          // Leave the field out entirely when it does not resolve, rather than
          // writing `null` over the existing category of every selected row -
          // this path patches up to 500 expenses in one statement (ABA-566).
          if (resolved) updateData.categoryId = resolved;
          else complete = false;
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.expense.updateMany({
        where: { id: { in: ownedIds }, accountId },
        data: updateData,
      });

      // An expense is in one project: the other links go, as in ExpensesService.update.
      if (targetProjectId !== undefined) {
        await tx.projectExpense.updateMany({
          where: {
            expenseId: { in: ownedIds },
            isDeleted: false,
            ...(targetProjectId ? { projectId: { not: targetProjectId } } : {}),
          },
          data: { isDeleted: true },
        });
        if (targetProjectId) {
          const project = targetProjectId;
          await tx.projectExpense.createMany({
            data: ownedIds.map((expenseId) => ({ projectId: project, expenseId })),
            skipDuplicates: true,
          });
          // skipDuplicates leaves a soft-deleted link of the same pair dead; revive it.
          await tx.projectExpense.updateMany({
            where: { projectId: project, expenseId: { in: ownedIds }, isDeleted: true },
            data: { isDeleted: false },
          });
        }
      }

      if (!isDeleted && tagIds !== undefined && tagIds.length > 0) {
        // tagIds may be server PKs or mobile clientIds — resolve both.
        const validTags = await tx.tag.findMany({
          where: { accountId, OR: [{ id: { in: tagIds } }, { clientId: { in: tagIds } }] },
          select: { id: true },
        });
        const validTagIds = validTags.map((t) => t.id);
        if (validTagIds.length < new Set(tagIds).size) complete = false;

        // Only NEW links count toward Tag.usageCount (as in TagsService.addToExpense):
        // a live link is left alone, a soft-deleted one is re-activated and counts once.
        const existingLinks = validTagIds.length
          ? await tx.expenseTag.findMany({
              where: { expenseId: { in: ownedIds }, tagId: { in: validTagIds } },
              select: { expenseId: true, tagId: true, isDeleted: true },
            })
          : [];
        const linkState = new Map(existingLinks.map((l) => [`${l.expenseId}:${l.tagId}`, l.isDeleted]));
        const added = new Map<string, number>();

        for (const expenseId of ownedIds) {
          for (const tagId of validTagIds) {
            const isDeletedLink = linkState.get(`${expenseId}:${tagId}`);
            if (isDeletedLink === false) continue;
            await tx.expenseTag.upsert({
              where: { expenseId_tagId: { expenseId, tagId } },
              create: { expenseId, tagId },
              update: { isDeleted: false },
            });
            added.set(tagId, (added.get(tagId) ?? 0) + 1);
          }
        }

        for (const [tagId, count] of added) {
          await tx.tag.update({ where: { id: tagId }, data: { usageCount: { increment: count } } });
        }
      }
    });

    await invalidateExpenseChatCache(this.cacheService, accountId);

    // A bulk recategorization is the same signal as a single edit
    // (ExpensesService.update learns from it): teach merchant → category, so
    // the next import or categorize pass resolves these merchants for free.
    if (!isDeleted && typeof updateData.categoryId === 'string' && this.merchantRules) {
      const merchants = new Set(
        owned.filter((e) => !e.isPrivate).map((e) => (e.merchant ?? '').trim().toLowerCase()).filter((m) => m.length > 0),
      );
      for (const merchant of merchants) {
        void this.merchantRules
          .upsertRule(accountId, merchant, updateData.categoryId)
          .catch(logFireAndForget(this.logger, 'ExpenseBulkService.learnMerchantRule'));
      }
    }

    // Recategorising or deleting in bulk moves expenses in or out of a child's category rule (ABA-802).
    void applyChildCategoryRules(this.prisma, accountId).catch(
      logFireAndForget(this.logger, 'ExpenseBulkService.applyChildCategoryRules'),
    );
    void applyVehicleCategoryRules(this.prisma, accountId).catch(
      logFireAndForget(this.logger, 'ExpenseBulkService.applyVehicleCategoryRules'),
    );
    void applyPetCategoryRules(this.prisma, accountId).catch(
      logFireAndForget(this.logger, 'ExpenseBulkService.applyPetCategoryRules'),
    );
    return { updated: ownedIds.length, complete };
  }
}
