import type { Prisma, PrismaClient } from '@prisma/client';
import { applyCostCategoryRules, parseCostRules } from '../../common/utils/category-cost-rules';
import { RULE_EXPENSE_SELECT } from '../../common/utils/category-rule-eligibility';
import { PET_COST_KINDS } from './pet-history.util';

type Db = PrismaClient | Prisma.TransactionClient;

export type PetCostKind = (typeof PET_COST_KINDS)[number];

/** A person's "not a pet cost": the row a removal leaves so a category rule does not put it back. */
export const PET_COST_NONE = 'none';

export type PetCategoryRule = {
  categoryId: string;
  kind: PetCostKind;
};

/** Reads `Pet.categoryRules` defensively — it is JSON. */
export function parsePetCategoryRules(value: unknown): PetCategoryRule[] {
  return parseCostRules(value, PET_COST_KINDS);
}

/**
 * A pet's category rule (ABA-833, mirroring the vehicles' ABA-803): every live
 * expense whose own category the pet claims is that pet's cost of the claimed
 * kind. Materialised as `PetCost` rows with `source = 'category'`; idempotent.
 *
 * - Releases rule rows whose expense left the category or stopped qualifying
 *   (`category-rule-eligibility.ts`), or whose pet no longer claims the category with that kind.
 * - Attributes an expense in a claimed category unless a person decided about
 *   it: a `source = null` cost row, including a `none` tombstone.
 * - When two pets claim one category, the first (oldest) pet wins.
 */
export async function applyPetCategoryRules(
  db: Db,
  accountId: string,
): Promise<{ attributed: number; released: number }> {
  return applyCostCategoryRules<PetCostKind>(accountId, {
    loadOwners: () =>
      db.pet.findMany({
        where: { accountId, isDeleted: false },
        select: { id: true, categoryRules: true, archivedAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    parseRules: parsePetCategoryRules,
    loadRuleRows: async () => {
      const rows = await db.petCost.findMany({
        where: { accountId, source: 'category' },
        select: { id: true, petId: true, kind: true, expense: { select: RULE_EXPENSE_SELECT } },
      });
      return rows.map((r) => ({ id: r.id, ownerId: r.petId, kind: r.kind, expense: r.expense }));
    },
    deleteRows: (ids) => db.petCost.deleteMany({ where: { id: { in: ids } } }),
    loadCandidates: async (where) => {
      const rows = await db.expense.findMany({
        where: { ...where, OR: [{ petCost: { is: null } }, { petCost: { is: { source: 'category' } } }] },
        select: { id: true, categoryId: true, petCost: { select: { petId: true, kind: true } } },
      });
      return rows.map((e) => ({
        id: e.id,
        categoryId: e.categoryId,
        current: e.petCost ? { ownerId: e.petCost.petId, kind: e.petCost.kind } : null,
      }));
    },
    attribute: (expenseId, { ownerId: petId, kind }) =>
      db.petCost.upsert({
        where: { expenseId },
        create: { accountId, petId, expenseId, kind, source: 'category' },
        update: { petId, kind, source: 'category' },
      }),
  });
}
