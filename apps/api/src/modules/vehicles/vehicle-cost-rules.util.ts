import type { Prisma, PrismaClient } from '@prisma/client';
import { applyCostCategoryRules, parseCostRules } from '../../common/utils/category-cost-rules';
import { RULE_EXPENSE_SELECT } from '../../common/utils/category-rule-eligibility';

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Cost kinds (ABA-803). A fill-up with litres and odometer lives in FuelLog; `fuel` here is a fuel
 * purchase known only by its amount (ABA-804) — it counts in the cost of ownership, never in
 * consumption. `none` is a person's "not a car cost".
 */
export const VEHICLE_COST_KINDS = ['fuel', 'service', 'insurance', 'parking', 'tax', 'other'] as const;
export type VehicleCostKind = (typeof VEHICLE_COST_KINDS)[number];

export interface VehicleCategoryRule {
  categoryId: string;
  kind: VehicleCostKind;
}

/** Reads `Vehicle.categoryRules` defensively — it is JSON. */
export function parseCategoryRules(value: unknown): VehicleCategoryRule[] {
  return parseCostRules(value, VEHICLE_COST_KINDS);
}

/**
 * A vehicle's category rule (ABA-803): every live expense whose own category
 * the vehicle claims is that vehicle's cost of the claimed kind. Materialised
 * as `VehicleCost` rows with `source = 'category'`; idempotent.
 *
 * - Releases rule rows whose expense left the category or stopped qualifying
 *   (`category-rule-eligibility.ts`), or whose vehicle no longer claims the category with that kind.
 * - Attributes an expense in a claimed category unless a person decided about
 *   it: a `source = null` cost row (including a `none` tombstone) or a fill-up.
 * - When two vehicles claim one category, the first (oldest) vehicle wins.
 */
export async function applyVehicleCategoryRules(
  db: Db,
  accountId: string,
): Promise<{ attributed: number; released: number }> {
  return applyCostCategoryRules<VehicleCostKind>(accountId, {
    loadOwners: () =>
      db.vehicle.findMany({
        where: { accountId, isDeleted: false },
        select: { id: true, categoryRules: true, archivedAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    parseRules: parseCategoryRules,
    loadRuleRows: async () => {
      const rows = await db.vehicleCost.findMany({
        where: { accountId, source: 'category' },
        select: { id: true, vehicleId: true, kind: true, expense: { select: RULE_EXPENSE_SELECT } },
      });
      return rows.map((r) => ({ id: r.id, ownerId: r.vehicleId, kind: r.kind, expense: r.expense }));
    },
    deleteRows: (ids) => db.vehicleCost.deleteMany({ where: { id: { in: ids } } }),
    loadCandidates: async (where) => {
      const rows = await db.expense.findMany({
        where: {
          ...where,
          fuelLog: { is: null },
          OR: [{ vehicleCost: { is: null } }, { vehicleCost: { is: { source: 'category' } } }],
        },
        select: { id: true, categoryId: true, vehicleCost: { select: { vehicleId: true, kind: true } } },
      });
      return rows.map((e) => ({
        id: e.id,
        categoryId: e.categoryId,
        current: e.vehicleCost ? { ownerId: e.vehicleCost.vehicleId, kind: e.vehicleCost.kind } : null,
      }));
    },
    attribute: (expenseId, { ownerId: vehicleId, kind }) =>
      db.vehicleCost.upsert({
        where: { expenseId },
        create: { accountId, vehicleId, expenseId, kind, source: 'category' },
        update: { vehicleId, kind, source: 'category' },
      }),
  });
}
