import { PetsService } from './pets.service';
import { BulkPetCostDto, CreatePetDto, SetPetCostDto, UpdatePetDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class PetsController {
    private readonly pets;
    constructor(pets: PetsService);
    findAll(req: AuthenticatedRequest): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        species: string;
        birthday: Date | null;
        nextVaccinationDate: Date | null;
        nextParasiteTreatmentDate: Date | null;
    }[]>;
    create(req: AuthenticatedRequest, dto: CreatePetDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        species: string;
        birthday: Date | null;
        nextVaccinationDate: Date | null;
        nextParasiteTreatmentDate: Date | null;
    } | {
        rulesApplied: {
            attributed: number;
            released: number;
        };
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        species: string;
        birthday: Date | null;
        nextVaccinationDate: Date | null;
        nextParasiteTreatmentDate: Date | null;
    }>;
    costForExpense(req: AuthenticatedRequest, expenseId: string): Promise<{
        cost: {
            source: string | null;
            kind: string;
            petId: string;
        } | null;
    }>;
    removeCost(req: AuthenticatedRequest, expenseId: string): Promise<{
        success: boolean;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdatePetDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        species: string;
        birthday: Date | null;
        nextVaccinationDate: Date | null;
        nextParasiteTreatmentDate: Date | null;
    } | {
        rulesApplied: {
            attributed: number;
            released: number;
        };
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        species: string;
        birthday: Date | null;
        nextVaccinationDate: Date | null;
        nextParasiteTreatmentDate: Date | null;
    }>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    history(req: AuthenticatedRequest, id: string, monthsRaw?: string): Promise<import("./pet-history.util").PetHistory & {
        yearTotal: number;
        currencyCode: string;
        fxApproximate: boolean;
    }>;
    categoryRules(req: AuthenticatedRequest, id: string): Promise<{
        rules: {
            ids: string[];
            categoryId: string;
            kind: import("./pet-cost-rules.util").PetCostKind;
        }[];
    }>;
    costs(req: AuthenticatedRequest, id: string): Promise<({
        expense: {
            id: string;
            currencyCode: string;
            amount: import("@prisma/client/runtime/library").Decimal;
            description: string | null;
            merchant: string | null;
            date: Date;
            clientId: string;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        source: string | null;
        accountId: string;
        kind: string;
        expenseId: string;
        petId: string;
    })[]>;
    setCostsBulk(req: AuthenticatedRequest, id: string, dto: BulkPetCostDto): Promise<{
        assigned: number;
        notFound: number;
    }>;
    setCost(req: AuthenticatedRequest, id: string, expenseId: string, dto: SetPetCostDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        source: string | null;
        accountId: string;
        kind: string;
        expenseId: string;
        petId: string;
    }>;
}
