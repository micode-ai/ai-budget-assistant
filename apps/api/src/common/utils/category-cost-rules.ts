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
  /** Owners that are not deleted, archived ones included, oldest first. */
  loadOwners(): Promise<{ id: string; categoryRules: unknown; archivedAt?: Date | null }[]>;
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

/**
 * Releases rule rows that no longer hold, then attributes unclaimed expenses. Idempotent.
 *
 * An archived owner (a sold car, a past pet) is frozen: it claims nothing new, its rows are
 * released only when the expense stops qualifying or leaves the owner's own categories, and no
 * other owner takes them over — otherwise a replacement car would swallow the old one's history.
 * The same holds between live owners: when two have a rule for one category, the oldest claims
 * new expenses and rows already claimed stay where they are.
 */
export async function applyCostCategoryRules<K extends string>(
  accountId: string,
  store: CostRuleStore<K>,
): Promise<{ attributed: number; released: number }> {
  const byCategory = new Map<string, CostClaim<K>>();
  /** `owner|category` -> kind for every live rule, not only the one that claims new expenses. */
  const live = new Map<string, K>();
  /** Archived owner id -> the categories of its own rules. */
  const frozen = new Map<string, Set<string>>();
  for (const owner of await store.loadOwners()) {
    const rules = store.parseRules(owner.categoryRules);
    if (owner.archivedAt) {
      frozen.set(owner.id, new Set(rules.map((r) => r.categoryId)));
      continue;
    }
    for (const r of rules) {
      live.set(`${owner.id}|${r.categoryId}`, r.kind);
      if (!byCategory.has(r.categoryId)) byCategory.set(r.categoryId, { ownerId: owner.id, kind: r.kind });
    }
  }

  const stale = (await store.loadRuleRows()).filter((row) => {
    const categoryId = ruleCategoryOf(row.expense);
    const kept = frozen.get(row.ownerId);
    // The kind stays as it was recorded: a move between two of its categories keeps the row.
    if (kept) return !categoryId || !kept.has(categoryId);
    return !categoryId || live.get(`${row.ownerId}|${categoryId}`) !== row.kind;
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
      if (e.current && frozen.has(e.current.ownerId)) continue;
      const want = byCategory.get(e.categoryId!)!;
      // Still claimed under the owner's own rule: a restored car must not swallow the history of
      // the one that replaced it.
      if (e.current && live.get(`${e.current.ownerId}|${e.categoryId}`) === e.current.kind) continue;
      await store.attribute(e.id, want);
      attributed++;
    }
  }
  return { attributed, released: stale.length };
}
