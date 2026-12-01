import type { Prisma, PrismaClient } from '@prisma/client';
import { PET_COST_KINDS } from './pet-history.util';
type Db = PrismaClient | Prisma.TransactionClient;
export type PetCostKind = (typeof PET_COST_KINDS)[number];
export declare const PET_COST_NONE = "none";
export type PetCategoryRule = {
    categoryId: string;
    kind: PetCostKind;
};
export declare function parsePetCategoryRules(value: unknown): PetCategoryRule[];
export declare function applyPetCategoryRules(db: Db, accountId: string): Promise<{
    attributed: number;
    released: number;
}>;
export {};
