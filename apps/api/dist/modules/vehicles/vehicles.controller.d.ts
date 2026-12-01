import { VehiclesService } from './vehicles.service';
import { BulkVehicleCostDto, CreateVehicleDto, MoveVehicleDto, SetVehicleCategoryRulesDto, SetVehicleCostDto, UpdateVehicleDto, UpsertFuelLogDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class VehiclesController {
    private readonly vehicles;
    constructor(vehicles: VehiclesService);
    findAll(req: AuthenticatedRequest): import(".prisma/client").Prisma.PrismaPromise<{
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
    create(req: AuthenticatedRequest, dto: CreateVehicleDto): import(".prisma/client").Prisma.Prisma__VehicleClient<{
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
    fuelLogForExpense(req: AuthenticatedRequest, expenseId: string): Promise<{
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
    removeCost(req: AuthenticatedRequest, expenseId: string): Promise<{
        success: boolean;
    }>;
    removeFuelLog(req: AuthenticatedRequest, expenseId: string): Promise<{
        success: boolean;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateVehicleDto): Promise<{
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
    move(req: AuthenticatedRequest, id: string, dto: MoveVehicleDto): Promise<{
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
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    stats(req: AuthenticatedRequest, id: string): Promise<import("./fuel-stats.util").VehicleStats & {
        currencyCode: string;
        fxApproximate: boolean;
        ownership: import("./vehicles.service").Ownership;
        latestOdometerKm: number | null;
        serviceForecast: import("./service-interval.util").ServiceForecast | null;
    }>;
    history(req: AuthenticatedRequest, id: string, monthsRaw?: string): Promise<import("./vehicle-history.util").VehicleHistory & {
        currencyCode: string;
        fxApproximate: boolean;
        latestOdometerKm: number | null;
        serviceForecast: import("./service-interval.util").ServiceForecast | null;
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
        vehicleId: string;
    })[]>;
    setCostsBulk(req: AuthenticatedRequest, id: string, dto: BulkVehicleCostDto): Promise<{
        assigned: number;
        skipped: number;
        notFound: number;
    }>;
    setCost(req: AuthenticatedRequest, id: string, expenseId: string, dto: SetVehicleCostDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        source: string | null;
        accountId: string;
        kind: string;
        expenseId: string;
        vehicleId: string;
    }>;
    categoryRules(req: AuthenticatedRequest, id: string): Promise<{
        rules: {
            ids: string[];
            categoryId: string;
            kind: import("./vehicle-cost-rules.util").VehicleCostKind;
        }[];
    }>;
    setCategoryRules(req: AuthenticatedRequest, id: string, dto: SetVehicleCategoryRulesDto): Promise<{
        attributed: number;
        released: number;
        rules: {
            ids: string[];
            categoryId: string;
            kind: import("./vehicle-cost-rules.util").VehicleCostKind;
        }[];
    }>;
    fuelLogs(req: AuthenticatedRequest, id: string): Promise<({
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
    upsertFuelLog(req: AuthenticatedRequest, id: string, expenseId: string, dto: UpsertFuelLogDto): Promise<{
        id: string;
        createdAt: Date;
        accountId: string;
        expenseId: string;
        vehicleId: string;
        liters: import("@prisma/client/runtime/library").Decimal;
        odometerKm: number;
        isFullTank: boolean;
    }>;
}
