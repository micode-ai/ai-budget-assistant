import { Prisma } from '@prisma/client';
import { CreateExpenseDto } from './dto';
import { resolveShares } from './trip-share-calculator';

/**
 * The child rows `ExpensesService.create()` writes next to the expense. Each helper runs inside the
 * caller's transaction (`tx`) and takes a PK the caller already scoped to the account.
 *
 * `resolveCategoryId` is the caller's: it reads and auto-creates through the OUTER Prisma client,
 * never `tx`.
 */
type ResolveCategoryId = (rawCategoryId: string) => Promise<string | null>;

/**
 * Writes the receipt lines and returns one resolved category id per `dto.items` entry (same index),
 * which the post-create rule learning reads. Returns `[]` when nothing was written.
 *
 * An offline retry of a receipt resends its lines (ABA-749), and the first push may have landed with
 * only its response lost. On the update branch, lines are written only when the row has none yet, so
 * a retry never doubles them.
 */
export async function writeCreateItems(
  tx: Prisma.TransactionClient,
  expenseId: string,
  items: CreateExpenseDto['items'],
  isNew: boolean,
  resolveCategoryId: ResolveCategoryId,
): Promise<Array<string | null>> {
  if (!items || items.length === 0) return [];
  if (!isNew && (await tx.expenseItem.count({ where: { expenseId, isDeleted: false } })) > 0) return [];

  // Items address a category by the client's own local id — the same reason dto.categoryId and
  // dto.splits[].categoryId are resolved before being written.
  //
  // Resolved once per DISTINCT value, sequentially — never a Promise.all over the raw list. Receipt
  // lines routinely repeat a category (that is the whole point of grouping them), and
  // resolveCategoryId AUTO-CREATES a category when a name-style id matches nothing. Two lines
  // carrying the same not-yet-existing name would both miss the findFirst, both create, and one
  // would throw P2002 against `@@unique([accountId, name, type])`. Inside the create transaction
  // that rejection aborts the whole create, so the user's receipt save 500s — reachable whenever a
  // local-only category is picked for two or more lines in ItemCategorySheet. Deduplicating also
  // removes N-1 redundant round-trips per receipt.
  const distinctCategoryIds = Array.from(
    new Set(items.map((item) => item.categoryId).filter((c): c is string => !!c)),
  );
  const resolvedByRawId = new Map<string, string | null>();
  for (const rawCategoryId of distinctCategoryIds) {
    resolvedByRawId.set(rawCategoryId, await resolveCategoryId(rawCategoryId));
  }
  const categoryIds = items.map((item) =>
    item.categoryId ? resolvedByRawId.get(item.categoryId) ?? null : null,
  );

  await tx.expenseItem.createMany({
    data: items.map((item, index) => ({
      expenseId,
      description: item.description,
      canonicalName: item.canonicalName ?? null,
      categoryId: categoryIds[index],
      quantity: item.quantity ?? 1,
      unitPrice: item.unitPrice ?? 0,
      totalPrice: item.totalPrice,
      lineDiscount: item.lineDiscount ?? 0,
      sortOrder: item.sortOrder ?? index,
    })),
    skipDuplicates: true,
  });
  return categoryIds;
}

/** Links the tags that exist on the server; unknown ids are skipped silently (not synced yet). */
export async function writeCreateTags(
  tx: Prisma.TransactionClient,
  accountId: string,
  expenseId: string,
  tagIds: string[] | undefined,
): Promise<void> {
  if (!tagIds || tagIds.length === 0) return;

  const existingTags = await tx.tag.findMany({
    where: { accountId, OR: [{ id: { in: tagIds } }, { clientId: { in: tagIds } }] }, // never another account's tag (ABA-809)
    select: { id: true },
  });
  const validTagIds = existingTags.map((t) => t.id);
  if (validTagIds.length === 0) return;

  await tx.expenseTag.createMany({
    data: validTagIds.map((tagId) => ({ expenseId, tagId })),
    skipDuplicates: true,
  });
  await tx.tag.updateMany({
    where: { id: { in: validTagIds } },
    data: { usageCount: { increment: 1 } },
  });
}

/** Links the project, found by server id OR clientId, inside this account only. */
export async function writeCreateProject(
  tx: Prisma.TransactionClient,
  accountId: string,
  expenseId: string,
  projectId: string | undefined | null,
): Promise<void> {
  if (!projectId) return;

  // A bare findUnique once linked another account's project to this row (ABA-809).
  const project = await tx.project.findFirst({
    where: { accountId, isDeleted: false, OR: [{ id: projectId }, { clientId: projectId }] },
    select: { id: true },
  });
  if (!project) return;

  await tx.projectExpense.upsert({
    where: { projectId_expenseId: { projectId: project.id, expenseId } },
    create: { projectId: project.id, expenseId },
    update: { isDeleted: false },
  });
}

/**
 * Category splits; a split whose category does not resolve is dropped. Like the lines, a retry
 * resends them, so on the update branch they are written only when the row has none.
 */
export async function writeCreateSplits(
  tx: Prisma.TransactionClient,
  expenseId: string,
  splits: CreateExpenseDto['splits'],
  isNew: boolean,
  resolveCategoryId: ResolveCategoryId,
): Promise<void> {
  if (!splits || splits.length === 0) return;
  if (!isNew && (await tx.expenseCategorySplit.count({ where: { expenseId, isDeleted: false } })) > 0) return;

  const resolved = await Promise.all(
    splits.map(async (split) => {
      const categoryId = await resolveCategoryId(split.categoryId);
      return categoryId ? { ...split, categoryId } : null;
    }),
  );
  const valid = resolved.filter((s): s is NonNullable<typeof s> => s !== null);
  if (valid.length === 0) return;

  await tx.expenseCategorySplit.createMany({
    data: valid.map((split) => ({
      expenseId,
      categoryId: split.categoryId,
      amount: split.amount,
      percentage: split.percentage,
      notes: split.notes,
    })),
  });
}

/**
 * Trip expense shares: always fully replaced (delete + recreate), never partial-patched. No-op for
 * every non-trip expense — `shares` is undefined/empty there. Shared by create() and update().
 */
export async function replaceTripShares(
  tx: Prisma.TransactionClient,
  expenseId: string,
  total: number,
  splitType: CreateExpenseDto['splitType'],
  shares: CreateExpenseDto['shares'],
): Promise<void> {
  if (!shares || shares.length === 0) return;

  const resolved = resolveShares(total, splitType ?? 'equal', shares);
  await tx.tripExpenseShare.deleteMany({ where: { expenseId } });
  await tx.tripExpenseShare.createMany({
    data: resolved.map((r) => ({
      expenseId,
      userId: r.userId,
      shareType: splitType ?? 'equal',
      shareAmount: r.shareAmount,
    })),
  });
}
