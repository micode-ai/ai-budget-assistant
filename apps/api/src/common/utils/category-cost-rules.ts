import type { Prisma } from '@prisma/client';
import { RULE_ELIGIBLE_EXPENSE, ruleCategoryOf, type RuleExpenseState } from './category-rule-eligibility';

/** The engine behind the vehicle (ABA-803) and pet (ABA-833) category rules: one owner and one kind per expense. */

export interface CostCategoryRule<K extends string> {
  categoryId: string;
  kind: K;
}

/** Who a cost row belongs to and as what. */
export interface CostClaim<K extends string> {
  ownerId: string;
  kind: K;
}

export interface CostRuleStore<K extends string> {
  /** Live owners, oldest first. */
  loadOwners(): Promise<{ id: string; categoryRules: unknown }[]>;
  parseRules(value: unknown): CostCategoryRule<K>[];
  /** The account's `source = 'category'` cost rows. */
  loadRuleRows(): Promise<{ id: string; ownerId: string; kind: string; expense: RuleExpenseState }[]>;
  deleteRows(ids: string[]): Promise<unknown>;
  /**
   * Expenses matching `where` that no person decided about, each with its current
   * rule row. The store adds its own exclusions (a manual cost row, a fill-up).
   */
  loadCandidates(
    where: Prisma.ExpenseWhereInput,
  ): Promise<{ id: string; categoryId: string | null; current: { ownerId: string; kind: string } | null }[]>;
  attribute(expenseId: string, claim: CostClaim<K>): Promise<unknown>;
}

/** Reads a `categoryRules` JSON column defensively. */
export function parseCostRules<K extends string>(value: unknown, kinds: readonly K[]): CostCategoryRule<K>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (r): r is CostCategoryRule<K> =>
      !!r &&
      typeof (r as CostCategoryRule<K>).categoryId === 'string' &&
      (kinds as readonly string[]).includes((r as CostCategoryRule<K>).kind),
  );
}

/** Releases rule rows that no longer hold, then attributes unclaimed expenses. Idempotent. */
export async function applyCostCategoryRules<K extends string>(
  accountId: string,
  store: CostRuleStore<K>,
): Promise<{ attributed: number; released: number }> {
  const byCategory = new Map<string, CostClaim<K>>();
  for (const owner of await store.loadOwners()) {
    for (const r of store.parseRules(owner.categoryRules)) {
      if (!byCategory.has(r.categoryId)) byCategory.set(r.categoryId, { ownerId: owner.id, kind: r.kind });
    }
  }

  const stale = (await store.loadRuleRows()).filter((row) => {
    const categoryId = ruleCategoryOf(row.expense);
    const want = categoryId ? byCategory.get(categoryId) : undefined;
    return !want || want.ownerId !== row.ownerId || want.kind !== row.kind;
  });
  if (stale.length > 0) await store.deleteRows(stale.map((r) => r.id));

  let attributed = 0;
  if (byCategory.size > 0) {
    const expenses = await store.loadCandidates({
      accountId,
      ...RULE_ELIGIBLE_EXPENSE,
      categoryId: { in: [...byCategory.keys()] },
    });
    for (const e of expenses) {
      const want = byCategory.get(e.categoryId!)!;
      if (e.current && e.current.ownerId === want.ownerId && e.current.kind === want.kind) continue;
      await store.attribute(e.id, want);
      attributed++;
    }
  }
  return { attributed, released: stale.length };
}
