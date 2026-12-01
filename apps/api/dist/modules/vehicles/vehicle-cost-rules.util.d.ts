import type { Prisma, PrismaClient } from '@prisma/client';
type Db = PrismaClient | Prisma.TransactionClient;
export declare const VEHICLE_COST_KINDS: readonly ["fuel", "service", "insurance", "parking", "tax", "other"];
export type VehicleCostKind = (typeof VEHICLE_COST_KINDS)[number];
export interface VehicleCategoryRule {
    categoryId: string;
    kind: VehicleCostKind;
}
export declare function parseCategoryRules(value: unknown): VehicleCategoryRule[];
export declare function applyVehicleCategoryRules(db: Db, accountId: string): Promise<{
    attributed: number;
    released: number;
}>;
export {};
