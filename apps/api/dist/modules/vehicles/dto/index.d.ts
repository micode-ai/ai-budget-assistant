export declare const FUEL_TYPES: readonly ["petrol", "diesel", "lpg", "electric", "hybrid", "other"];
export declare class CreateVehicleDto {
    name: string;
    fuelType?: string;
}
export declare class UpdateVehicleDto {
    name?: string;
    fuelType?: string;
    nextInsuranceDate?: string | null;
    nextInspectionDate?: string | null;
    nextServiceDate?: string | null;
    nextServiceOdometer?: number | null;
    serviceIntervalKm?: number | null;
    lastServiceKm?: number | null;
}
export declare class UpsertFuelLogDto {
    liters: number;
    odometerKm: number;
    isFullTank?: boolean;
}
export declare class MoveVehicleDto {
    targetAccountId: string;
}
export declare class SetVehicleCostDto {
    kind: string;
}
export declare class VehicleCategoryRuleDto {
    categoryId: string;
    kind: string;
}
export declare class SetVehicleCategoryRulesDto {
    rules: VehicleCategoryRuleDto[];
}
export declare class BulkVehicleCostDto {
    expenseIds: string[];
    kind: string;
}
