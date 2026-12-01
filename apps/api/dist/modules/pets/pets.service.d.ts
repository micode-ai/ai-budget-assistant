import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { BulkPetCostDto, CreatePetDto, SetPetCostDto, UpdatePetDto } from './dto';
import { PetHistory } from './pet-history.util';
import { type PetCostKind } from './pet-cost-rules.util';
export declare class PetsService {
    private prisma;
    private readonly exchangeRateService;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService);
    findAll(accountId: string): import(".prisma/client").Prisma.PrismaPromise<{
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
    create(accountId: string, userId: string, dto: CreatePetDto): Promise<{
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
    findOne(accountId: string, id: string): Promise<{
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
    update(accountId: string, id: string, dto: UpdatePetDto): Promise<{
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
    remove(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
    private resolveRules;
    getCategoryRules(accountId: string, petId: string): Promise<{
        rules: {
            ids: string[];
            categoryId: string;
            kind: PetCostKind;
        }[];
    }>;
    findCostForExpense(accountId: string, expenseIdOrClientId: string): Promise<{
        cost: {
            source: string | null;
            kind: string;
            petId: string;
        } | null;
    }>;
    private resolveExpense;
    setCost(accountId: string, petId: string, expenseIdOrClientId: string, dto: SetPetCostDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        source: string | null;
        accountId: string;
        kind: string;
        expenseId: string;
        petId: string;
    }>;
    setCostsBulk(accountId: string, petId: string, dto: BulkPetCostDto): Promise<{
        assigned: number;
        notFound: number;
    }>;
    removeCost(accountId: string, expenseIdOrClientId: string): Promise<{
        success: boolean;
    }>;
    private isClaimedByRule;
    listCosts(accountId: string, petId: string): Promise<({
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
    getHistory(accountId: string, petId: string, months: number, baseCurrency?: string, now?: Date): Promise<PetHistory & {
        yearTotal: number;
        currencyCode: string;
        fxApproximate: boolean;
    }>;
}
