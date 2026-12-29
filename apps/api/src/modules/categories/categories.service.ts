import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { bumpChatCacheVersion } from '../../common/cache/chat-cache-key';
import { touchExpenses } from '../expenses/expense-touch.util';
import type { Category } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { EmbeddingService } from '../ai/services/embedding.service';
import { CacheService } from '../../common/cache/cache.service';
import { isDepositCategoryName } from '../../common/utils/deposit-category';
import { createOrReuseKeyed, matchKeyedCategory } from '../../common/utils/category-key.util';
import { withoutEmbedding } from '../../common/utils/strip-embedding';
import { changedFields, cipherColumns } from '../../common/utils/encrypted-payload';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly cacheService: CacheService,
  ) {}

  private invalidateChatCache(accountId: string): void {
    if (!accountId) return;
    void bumpChatCacheVersion(this.cacheService, accountId);
  }

  /**
   * Two-level hierarchy guard. `parentId` may be a server id or a mobile
   * clientId; returns the RESOLVED server PK, which is what must be written.
   * `categoryId` is the resolved PK of the category being edited (null on
   * create).
   */
  private async assertValidParent(
    accountId: string,
    categoryId: string | null,
    parentId: string,
    type: string,
    childName: string,
  ): Promise<string> {
    const invalid = () => new BadRequestException('Invalid parent category');
    const parent = await this.prisma.category.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: parentId }, { clientId: parentId }] },
    });
    // The deposit category is never a parent AND never a child.
    if (isDepositCategoryName(childName)) throw invalid();
    if (!parent) throw invalid();
    if (categoryId && parent.id === categoryId) throw invalid();
    if (parent.parentId != null) throw invalid();
    if (parent.isArchived) throw invalid();
    if (parent.type !== type) throw invalid();
    if (isDepositCategoryName(parent.name)) throw invalid();
    if (categoryId) {
      const liveChildren = await this.prisma.category.count({
        where: { parentId: categoryId, isDeleted: false },
      });
      if (liveChildren > 0) throw invalid();
    }
    return parent.id;
  }

  async findAll(accountId: string) {
    // Get system categories and account's custom categories
    const categories = await this.prisma.category.findMany({
      where: {
        OR: [
          { isSystem: true },
          { accountId },
        ],
        isDeleted: false,
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
    return categories.map(withoutEmbedding);
  }

  /**
   * A category with this name+type already exists. Live one: return it as-is —
   * an existing category IS the correct answer to "create" it, and copying the
   * incoming icon/color over would silently restyle a category the user has
   * already customised. Soft-deleted one: revive it with the incoming values.
   */
  private async reuseExisting(existing: Category, accountId: string, userId: string, dto: any) {
    if (!existing.isDeleted) return this.unarchiveOnCreate(accountId, existing);

    const parentId =
      typeof dto.parentId === 'string' && dto.parentId
        ? await this.assertValidParent(accountId, existing.id, dto.parentId, existing.type, existing.name)
        : dto.parentId;
    let revived: Category;
    try {
      revived = await this.prisma.category.update({
        where: { id: existing.id },
        data: {
          isDeleted: false,
          isArchived: false,
          icon: dto.icon,
          color: dto.color,
          parentId,
          userId,
          ...cipherColumns(existing, dto, []),
        },
      });
    } catch (e: any) {
      // The revived row keeps its system key; a live row now holding the same
      // key trips the partial unique. That live row IS the answer.
      if (e?.code !== 'P2002') throw e;
      const live = await this.prisma.category.findMany({
        where: { accountId, type: existing.type, isDeleted: false },
      });
      const winner = matchKeyedCategory(existing.name, existing.type as 'expense' | 'income', live);
      if (!winner) throw e;
      return this.unarchiveOnCreate(accountId, winner);
    }
    // Fire-and-forget: refresh embedding so semantic match picks it up.
    void this.embeddingService.embedAndStore('category', revived.id, revived.name);
    this.invalidateChatCache(accountId);
    return revived;
  }

  async create(accountId: string, userId: string, dto: any) {
    // Callers outside the controller (AI create_category, all three bots) pass a
    // bare object, so `type` carries no DTO validation. Default it the same way
    // the schema does, or an undefined would drop the type filter from the
    // lookup below and match a same-named category of the OTHER type.
    const type = dto.type ?? 'expense';

    // Offline-first idempotency: the mobile client may resend the same create
    // (sync retry, double-tap, lost response) with the same clientId. Return
    // the already-created row instead of violating @@unique([accountId, clientId]).
    if (dto.clientId) {
      const byClientId = await this.prisma.category.findFirst({
        where: { accountId, clientId: dto.clientId },
      });
      if (byClientId) return byClientId;
    }

    // The key rule runs over LIVE rows first: a live row that means the same
    // thing (same key in any language, or same name) always beats a soft-deleted
    // row with the exact name, which would otherwise be revived into a second
    // live category of the same meaning or into a key collision.
    const liveRows = await this.prisma.category.findMany({
      where: { accountId, type, isDeleted: false },
    });
    const liveMatch = matchKeyedCategory(dto.name, type, liveRows ?? []);
    if (liveMatch) return this.unarchiveOnCreate(accountId, liveMatch);

    // @@unique([accountId, name, type]) does not exclude soft-deleted rows, so
    // ANY existing row with this name+type blocks the insert — look for it
    // without filtering isDeleted. Only checking for soft-deleted ones (what
    // this did before) let a live duplicate fall through to create() and throw
    // P2002 as an unhandled 500: reachable from the app (same name typed
    // twice), from AI create_category, and from all three bots.
    const existing = await this.prisma.category.findFirst({
      where: { accountId, name: dto.name, type },
    });
    if (existing) return this.reuseExisting(existing, accountId, userId, dto);

    const parentId =
      typeof dto.parentId === 'string' && dto.parentId
        ? await this.assertValidParent(accountId, null, dto.parentId, type, dto.name)
        : dto.parentId;

    try {
      // The key rule lives in createOrReuseKeyed: a catalog name (in any
      // language) returns the account's live keyed row, otherwise the new row
      // gets the key. Key fields on `dto` are never read.
      let created = await createOrReuseKeyed(this.prisma, {
        accountId,
        userId,
        name: dto.name,
        icon: dto.icon,
        color: dto.color,
        type,
        parentId,
        clientId: dto.clientId ?? undefined,
        encryptedPayload: dto.encryptedPayload,
        encryptionKeyVersion: dto.encryptionKeyVersion,
      });
      created = await this.unarchiveOnCreate(accountId, created);
      void this.embeddingService.embedAndStore('category', created.id, created.name);
      this.invalidateChatCache(accountId);
      return created;
    } catch (e: any) {
      // A concurrent request won the race between the read above and this
      // insert (double-tap, an offline retry, an AI confirm racing a manual
      // add). Re-read and reuse instead of surfacing a 500. Safe to catch
      // here because there is no $transaction to poison (ABA-313).
      if (e?.code !== 'P2002') throw e;
      if (dto.clientId) {
        const racedByClientId = await this.prisma.category.findFirst({
          where: { accountId, clientId: dto.clientId },
        });
        if (racedByClientId) return racedByClientId;
      }
      const raced = await this.prisma.category.findFirst({
        where: { accountId, name: dto.name, type },
      });
      if (!raced) throw e;
      return this.reuseExisting(raced, accountId, userId, dto);
    }
  }

  /**
   * `identifier` is the server PK or the mobile's local clientId
   * (offline-first). Scoped to the account's own rows plus system categories.
   */
  private async resolveCategory(accountId: string, identifier: string) {
    return this.prisma.category.findFirst({
      where: {
        AND: [{ OR: [{ accountId }, { isSystem: true }] }, { OR: [{ id: identifier }, { clientId: identifier }] }],
      },
    });
  }

  /**
   * A rename collided with another of the account's categories. Deliberately a
   * 409 rather than a silent merge or a silent no-op: merging two categories
   * re-homes every expense, budget allocation and split behind them, which is
   * not a decision a PATCH should take on the user's behalf, and returning the
   * other category would answer a different question than the one asked.
   * Mirrors `remove()`'s existing conflict shape so the client reads both the
   * same way.
   *
   * `conflictIsDeleted` travels because the unique covers soft-deleted rows
   * too (ABA-392): "already exists" about a category the user deleted and can
   * no longer see is exactly the confusion that note documented, and only the
   * client can word it usefully.
   */
  private nameConflict(name: string, type: string, conflictIsDeleted: boolean | null) {
    return new ConflictException({
      statusCode: 409,
      message: 'A category with this name already exists',
      details: { name, type, conflictIsDeleted: conflictIsDeleted ?? false },
    });
  }

  async update(accountId: string, id: string, dto: any) {
    const category = await this.resolveCategory(accountId, id);
    if (!category) throw new NotFoundException('Category not found');

    // A system category has accountId: null and is global across every
    // account. RealSalaryService reads coicopDivision account-wide, so
    // letting an editor of ANY account set it on a system row would silently
    // change every OTHER account's real-salary weights — the one field here
    // whose effect is cross-tenant. Every other field on a system category
    // (rename, recolor, even soft-delete) is deliberately unchanged.
    if (dto?.coicopDivision !== undefined && category.accountId == null) {
      throw new ForbiddenException('coicopDivision can only be set on an account category');
    }

    // A system row is global: a label set on it would change every account's split.
    if (dto?.spendingNature !== undefined && category.accountId == null) {
      throw new ForbiddenException('spendingNature can only be set on an account category');
    }

    // systemKey / nameCustomized are server-owned: never taken from a client.
    const {
      clientId: _ignoredClientId,
      systemKey: _ignoredSystemKey,
      nameCustomized: _ignoredNameCustomized,
      // Archive state changes only through archive/restore (they cascade).
      isArchived: _ignoredIsArchived,
      encryptedPayload: _payload,
      encryptionKeyVersion: _keyVersion,
      ...rest
    } = dto ?? {};
    // A division picked here is the user's own answer (ABA-617): marked 'user'
    // so it is told apart from a seed-icon or classifier guess.
    if (rest.coicopDivision !== undefined) rest.coicopSource = 'user';

    // parentId: a non-empty string is validated and rewritten to the resolved
    // PK; null clears it; an absent field leaves the stored value untouched.
    if (typeof rest.parentId === 'string' && rest.parentId) {
      // A system category (accountId null) is global; a parent is one account's
      // row, so linking them would be a cross-tenant write.
      if (category.accountId == null) throw new BadRequestException('Invalid parent category');
      rest.parentId = await this.assertValidParent(accountId, category.id, rest.parentId, rest.type ?? category.type, rest.name ?? category.name);
    }

    // `@@unique([accountId, name, type])` covers BOTH columns this PATCH can
    // change, so a rename — or a type switch — onto another of the account's
    // categories violates it. `create` has guarded that since ABA-392; this
    // method never did, so the violation escaped as an unhandled P2002, i.e. a
    // 500, on a path the UI offers with no duplicate-name validation of its
    // own (ABA-565).
    const name = rest.name ?? category.name;
    const type = rest.type ?? category.type;
    // A system category carries `accountId: null`, and Postgres treats NULLs in
    // a unique as distinct, so the constraint cannot fire for one — probing
    // would reject what the database would accept.
    const touchesUnique = category.accountId != null && (name !== category.name || type !== category.type);

    if (touchesUnique) {
      // Excluding the row being edited is load-bearing: the edit form re-sends
      // `name` on every save, so a colour-only change would otherwise find
      // itself and reject a patch that changes nothing about the unique.
      const clash = await this.prisma.category.findFirst({
        where: { accountId: category.accountId, name, type, id: { not: category.id } },
      });
      if (clash) throw this.nameConflict(name, type, clash.isDeleted);
    }

    // Any rename of a keyed row is the user's own wording: stop the display
    // name following the UI language, whichever client sent the rename.
    const data: Record<string, unknown> = {
      ...rest,
      // Never onto a system row (accountId null): every account reads it, and the key is one account's.
      ...(category.accountId != null && cipherColumns(category, dto ?? {}, changedFields(category, rest, ['name']))),
    };
    if (category.systemKey && rest.name !== undefined && rest.name !== category.name) {
      data.nameCustomized = true;
    }

    // Keys are type-scoped: switching type detaches the row from its catalog
    // entry, so the display name goes back to being the stored name.
    if (category.systemKey && rest.type !== undefined && rest.type !== category.type) {
      data.systemKey = null;
      data.nameCustomized = false;
    }

    let updated: Category;
    try {
      updated = await this.prisma.category.update({
        where: { id: category.id },
        data,
      });
    } catch (e: any) {
      // A concurrent write took the name between the probe and this update.
      // `clientId` is stripped above, so `@@unique([accountId, name, type])` is
      // the only constraint this write can trip. Safe to catch here because
      // there is no $transaction to poison (ABA-313), same backstop as
      // `create`. Reported as a live clash: nothing renames a row *into* a
      // deleted state, so a soft-deleted row cannot appear in this window.
      if (e?.code !== 'P2002') throw e;
      throw this.nameConflict(name, type, null);
    }

    if (rest.name && rest.name !== category.name) {
      // Name changed — refresh embedding.
      void this.embeddingService.embedAndStore('category', updated.id, updated.name);
    }
    this.invalidateChatCache(accountId);
    return updated;
  }

  /** Creating a category that exists only in the archive brings it back instead of duplicating it. */
  private async unarchiveOnCreate(accountId: string, category: Category): Promise<Category> {
    if (!category.isArchived) return category;
    const { categories } = await this.restore(accountId, category.id);
    return categories.find((c) => c.id === category.id) ?? category;
  }

  async archive(accountId: string, id: string) {
    return this.setArchived(accountId, id, true);
  }

  async restore(accountId: string, id: string) {
    return this.setArchived(accountId, id, false);
  }

  /**
   * Archive hides the category and its subcategories from every place that
   * chooses one; nothing that already points at it moves. Restore brings back
   * the same set, plus the parent of a restored subcategory (a live child under
   * an archived parent would be unreachable in a grouped picker). Answers every
   * row whose state changed.
   */
  private async setArchived(accountId: string, id: string, isArchived: boolean) {
    const category = await this.resolveCategory(accountId, id);
    if (!category || category.isDeleted) throw new NotFoundException('Category not found');
    // A global system row would disappear from every account's pickers.
    if (category.accountId !== accountId) {
      throw new BadRequestException('A system category cannot be archived');
    }

    const related: Array<{ id: string } | { parentId: string }> = [{ id: category.id }, { parentId: category.id }];
    if (!isArchived && category.parentId) related.push({ id: category.parentId });

    const rows = await this.prisma.category.findMany({
      where: { accountId, isDeleted: false, isArchived: !isArchived, OR: related },
      select: { id: true },
    });
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return { categories: [] as Category[] };

    // `updatedAt` explicitly: `/sync/pull` selects by it (see `merge`).
    await this.prisma.category.updateMany({
      where: { id: { in: ids }, accountId },
      data: { isArchived, updatedAt: new Date() },
    });
    const categories = await this.prisma.category.findMany({ where: { id: { in: ids }, accountId } });
    this.invalidateChatCache(accountId);
    return { categories };
  }

  async remove(accountId: string, id: string) {
    // System categories have accountId: null on server, but are seeded locally with accountId.
    // On the API side, system categories are global. Soft-deleting a system category
    // hides it for ALL accounts (findAll filters isDeleted: false).
    // This is intentional per spec — system categories can be deleted.
    // `id` may be the server PK or the mobile's local id — always act on the
    // RESOLVED row's PK (same rule as update).
    const category = await this.resolveCategory(accountId, id);
    if (!category) throw new NotFoundException('Category not found');
    const resolvedId = category.id;

    // Check for related records
    const [expenses, incomes, budgetCategories, splits, children] =
      await Promise.all([
        this.prisma.expense.count({
          where: { categoryId: resolvedId, isDeleted: false },
        }),
        this.prisma.income.count({
          where: { categoryId: resolvedId, isDeleted: false },
        }),
        this.prisma.budgetCategory.count({
          where: { categoryId: resolvedId, isDeleted: false },
        }),
        this.prisma.expenseCategorySplit.count({
          where: { categoryId: resolvedId, isDeleted: false },
        }),
        this.prisma.category.count({
          where: { parentId: resolvedId, isDeleted: false },
        }),
      ]);

    const total = expenses + incomes + budgetCategories + splits + children;
    if (total > 0) {
      throw new ConflictException({
        statusCode: 409,
        message: 'Category has related records',
        details: { expenses, incomes, budgetCategories, splits, children },
      });
    }

    const removed = await this.prisma.category.update({
      where: { id: resolvedId },
      data: { isDeleted: true },
    });
    this.invalidateChatCache(accountId);
    return removed;
  }

  /**
   * Merge `id` into `targetId` and soft-delete `id`, in one `$transaction`.
   * Both ids may be a server PK or a mobile clientId; the RESOLVED PKs are what
   * get written. Decisions (category-delete-with-reassign):
   *  - budget allocations: SUM when the target already has a live one in the
   *    same budget (the combined category must keep the combined limit);
   *  - children are re-parented under the target — or flattened to roots when
   *    the target is itself a child (the hierarchy is two levels);
   *  - E2EE rows are refused (the sealed payload carries the old category id);
   *  - no undo in v1.
   * A system category (accountId null) is global, so it can never be a merge
   * source — repointing would touch other accounts' rows.
   */
  async merge(accountId: string, id: string, targetId: string) {
    const source = await this.resolveCategory(accountId, id);
    if (!source || source.isDeleted) throw new NotFoundException('Category not found');
    if (source.accountId !== accountId) {
      throw new BadRequestException('A system category cannot be merged');
    }
    const target = await this.resolveCategory(accountId, targetId);
    if (!target || target.isDeleted) throw new NotFoundException('Target category not found');
    if (target.id === source.id) throw new BadRequestException('Cannot merge a category into itself');
    if (target.type !== source.type) throw new BadRequestException('Target category must have the same type');
    if (target.isArchived) throw new BadRequestException('Target category is archived');
    if (source.encryptedPayload != null || target.encryptedPayload != null) {
      throw new BadRequestException('Encrypted categories cannot be merged');
    }

    const sourceId = source.id;
    const counts = await this.prisma.$transaction(async (tx) => {
      const [encExpenses, encIncomes, encSplits, encItems] = await Promise.all([
        tx.expense.count({ where: { accountId, categoryId: sourceId, isDeleted: false, encryptedPayload: { not: null } } }),
        tx.income.count({ where: { accountId, categoryId: sourceId, isDeleted: false, encryptedPayload: { not: null } } }),
        tx.expenseCategorySplit.count({
          where: { categoryId: sourceId, isDeleted: false, encryptedPayload: { not: null }, expense: { accountId } },
        }),
        tx.expenseItem.count({
          where: { categoryId: sourceId, isDeleted: false, encryptedPayload: { not: null }, expense: { accountId } },
        }),
      ]);
      if (encExpenses + encIncomes + encSplits + encItems > 0) {
        throw new BadRequestException('Encrypted transactions cannot be moved to another category');
      }

      // Include soft-deleted rows: a deleted transaction restored later must
      // not point at a deleted category. Except encrypted ones: the guard above
      // lets a soft-deleted encrypted row through, and its sealed payload still
      // names the source, so it stays on the (soft-deleted, FK-valid) source.
      //
      // `updatedAt` is set explicitly on every repointed row: `/sync/pull` and
      // the public changes feed select by `updatedAt > since`, so other devices
      // only see the move if it is bumped — not left to `@updatedAt` handling
      // on `updateMany`. `syncVersion` is deliberately NOT bumped (see
      // `touchExpenses`): it would turn the app's next push of the row into a
      // version conflict.
      const now = new Date();
      // Parents of moved splits/line items change what they show without their
      // own row changing — touch them first, while the children still name the source.
      await touchExpenses(tx, accountId, {
        OR: [
          { categorySplits: { some: { categoryId: sourceId, encryptedPayload: null } } },
          { items: { some: { categoryId: sourceId, encryptedPayload: null } } },
        ],
      });
      const expenses = await tx.expense.updateMany({
        where: { accountId, categoryId: sourceId, encryptedPayload: null },
        data: { categoryId: target.id, updatedAt: now },
      });
      const incomes = await tx.income.updateMany({
        where: { accountId, categoryId: sourceId, encryptedPayload: null },
        data: { categoryId: target.id, updatedAt: now },
      });
      const splits = await tx.expenseCategorySplit.updateMany({
        where: { categoryId: sourceId, encryptedPayload: null, expense: { accountId } },
        data: { categoryId: target.id, updatedAt: now },
      });
      await tx.expenseItem.updateMany({
        where: { categoryId: sourceId, encryptedPayload: null, expense: { accountId } },
        data: { categoryId: target.id, updatedAt: now },
      });
      await tx.merchantCategoryRule.updateMany({ where: { accountId, categoryId: sourceId }, data: { categoryId: target.id } });
      await tx.productCategoryRule.updateMany({ where: { accountId, categoryId: sourceId }, data: { categoryId: target.id } });

      // Budget allocations: `@@unique([budgetId, categoryId])` covers deleted
      // rows too, so look at every row of the target, not only live ones.
      const sourceAllocations = await tx.budgetCategory.findMany({
        where: { categoryId: sourceId, budget: { accountId } },
      });
      let budgetCategories = 0;
      for (const alloc of sourceAllocations) {
        const existing = await tx.budgetCategory.findFirst({
          where: { budgetId: alloc.budgetId, categoryId: target.id },
        });
        if (alloc.isDeleted) {
          // Nothing live to carry over; drop the row only if it would clash.
          if (existing) await tx.budgetCategory.delete({ where: { id: alloc.id } });
          else await tx.budgetCategory.update({ where: { id: alloc.id }, data: { categoryId: target.id } });
          continue;
        }
        budgetCategories++;
        if (!existing) {
          await tx.budgetCategory.update({ where: { id: alloc.id }, data: { categoryId: target.id } });
        } else if (existing.isDeleted) {
          await tx.budgetCategory.update({ where: { id: existing.id }, data: { isDeleted: false, amount: alloc.amount } });
          await tx.budgetCategory.update({ where: { id: alloc.id }, data: { isDeleted: true } });
        } else {
          await tx.budgetCategory.update({
            where: { id: existing.id },
            data: { amount: existing.amount.add(alloc.amount) },
          });
          await tx.budgetCategory.update({ where: { id: alloc.id }, data: { isDeleted: true } });
        }
      }

      // Children: under the target, or roots when the target is a child itself.
      const childParent = target.parentId == null ? target.id : null;
      const children = await tx.category.updateMany({
        where: { accountId, parentId: sourceId, isDeleted: false },
        data: { parentId: childParent, updatedAt: now },
      });
      // Target was a child of the source: it becomes a root.
      if (target.parentId === sourceId) {
        await tx.category.update({ where: { id: target.id }, data: { parentId: null } });
      }

      await tx.category.update({ where: { id: sourceId }, data: { isDeleted: true } });
      return {
        expenses: expenses.count,
        incomes: incomes.count,
        splits: splits.count,
        budgetCategories,
        children: children.count,
      };
    });

    this.invalidateChatCache(accountId);
    return { merged: true, sourceId, targetId: target.id, moved: counts };
  }
}
