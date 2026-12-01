import { PrismaService } from '../../database/prisma.service';
import { BulkVehicleCostDto, CreateVehicleDto, MoveVehicleDto, SetVehicleCategoryRulesDto, SetVehicleCostDto, UpdateVehicleDto, UpsertFuelLogDto } from './dto';
import { type VehicleCostKind } from './vehicle-cost-rules.util';
import { VehicleStats } from './fuel-stats.util';
import { type ServiceForecast } from './service-interval.util';
import { VehicleHistory } from './vehicle-history.util';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export interface Ownership {
    months: number;
    total: number;
    perMonth: number;
    byKind: Record<string, number>;
    kmLast12Months: number;
    costPerKm: number | null;
}
export declare class VehiclesService {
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
        fuelType: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        nextInsuranceDate: Date | null;
        nextInspectionDate: Date | null;
        nextServiceDate: Date | null;
        nextServiceOdometer: number | null;
        serviceOdometerNudgedFor: number | null;
        serviceIntervalKm: number | null;
        lastServiceKm: number | null;
    }[]>;
    create(accountId: string, userId: string, dto: CreateVehicleDto): import(".prisma/client").Prisma.Prisma__VehicleClient<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        fuelType: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        nextInsuranceDate: Date | null;
        nextInspectionDate: Date | null;
        nextServiceDate: Date | null;
        nextServiceOdometer: number | null;
        serviceOdometerNudgedFor: number | null;
        serviceIntervalKm: number | null;
        lastServiceKm: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(accountId: string, id: string, dto: UpdateVehicleDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        fuelType: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        nextInsuranceDate: Date | null;
        nextInspectionDate: Date | null;
        nextServiceDate: Date | null;
        nextServiceOdometer: number | null;
        serviceOdometerNudgedFor: number | null;
        serviceIntervalKm: number | null;
        lastServiceKm: number | null;
    }>;
    move(accountId: string, userId: string, id: string, dto: MoveVehicleDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        fuelType: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        nextInsuranceDate: Date | null;
        nextInspectionDate: Date | null;
        nextServiceDate: Date | null;
        nextServiceOdometer: number | null;
        serviceOdometerNudgedFor: number | null;
        serviceIntervalKm: number | null;
        lastServiceKm: number | null;
    }>;
    remove(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
    findOne(accountId: string, id: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        fuelType: string;
        categoryRules: import("@prisma/client/runtime/library").JsonValue;
        nextInsuranceDate: Date | null;
        nextInspectionDate: Date | null;
        nextServiceDate: Date | null;
        nextServiceOdometer: number | null;
        serviceOdometerNudgedFor: number | null;
        serviceIntervalKm: number | null;
        lastServiceKm: number | null;
    }>;
    listFuelLogs(accountId: string, vehicleId: string): Promise<({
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
        accountId: string;
        expenseId: string;
        vehicleId: string;
        liters: import("@prisma/client/runtime/library").Decimal;
        odometerKm: number;
        isFullTank: boolean;
    })[]>;
    findFuelLogForExpense(accountId: string, expenseIdOrClientId: string): Promise<{
        fuelLog: {
            id: string;
            createdAt: Date;
            accountId: string;
            expenseId: string;
            vehicleId: string;
            liters: import("@prisma/client/runtime/library").Decimal;
            odometerKm: number;
            isFullTank: boolean;
        } | null;
        cost: {
            source: string | null;
            kind: string;
            vehicleId: string;
        } | null;
    }>;
    lastFuelVehicleId(accountId: string): Promise<string | null>;
    private resolveExpense;
    setCost(accountId: string, vehicleId: string, expenseIdOrClientId: string, dto: SetVehicleCostDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        source: string | null;
        accountId: string;
        kind: string;
        expenseId: string;
        vehicleId: string;
    }>;
    private resetServiceCounter;
    private odometerAtLastService;
    private forecastFor;
    setCostsBulk(accountId: string, vehicleId: string, dto: BulkVehicleCostDto): Promise<{
        assigned: number;
        skipped: number;
        notFound: number;
    }>;
    removeCost(accountId: string, expenseIdOrClientId: string): Promise<{
        success: boolean;
    }>;
    listCosts(accountId: string, vehicleId: string): Promise<({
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
        vehicleId: string;
    })[]>;
    getCategoryRules(accountId: string, vehicleId: string): Promise<{
        rules: {
            ids: string[];
            categoryId: string;
            kind: VehicleCostKind;
        }[];
    }>;
    setCategoryRules(accountId: string, vehicleId: string, dto: SetVehicleCategoryRulesDto): Promise<{
        attributed: number;
        released: number;
        rules: {
            ids: string[];
            categoryId: string;
            kind: VehicleCostKind;
        }[];
    }>;
    private withIds;
    upsertFuelLog(accountId: string, vehicleId: string, expenseIdOrClientId: string, dto: UpsertFuelLogDto): Promise<{
        id: string;
        createdAt: Date;
        accountId: string;
        expenseId: string;
        vehicleId: string;
        liters: import("@prisma/client/runtime/library").Decimal;
        odometerKm: number;
        isFullTank: boolean;
    }>;
    removeFuelLog(accountId: string, expenseIdOrClientId: string): Promise<{
        success: boolean;
    }>;
    getStats(accountId: string, vehicleId: string, baseCurrency?: string): Promise<VehicleStats & {
        currencyCode: string;
        fxApproximate: boolean;
        ownership: Ownership;
        latestOdometerKm: number | null;
        serviceForecast: ServiceForecast | null;
    }>;
    getHistory(accountId: string, vehicleId: string, months: number, baseCurrency?: string): Promise<VehicleHistory & {
        currencyCode: string;
        fxApproximate: boolean;
        latestOdometerKm: number | null;
        serviceForecast: ServiceForecast | null;
    }>;
}
