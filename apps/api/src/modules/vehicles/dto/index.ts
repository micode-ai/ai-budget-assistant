import { IsDateString, ValidateIf, ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SUPPORTED_RATE_CURRENCIES } from '../../currency-exchange/exchange-rate.service';
import { VEHICLE_COST_KINDS } from '../vehicle-cost-rules.util';

export const FUEL_TYPES = ['petrol', 'diesel', 'lpg', 'electric', 'hybrid', 'other'] as const;

export class CreateVehicleDto {
  @IsString()
  @MaxLength(60)
  name: string;

  @IsOptional()
  @IsIn(FUEL_TYPES)
  fuelType?: string;
}

export class UpdateVehicleDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string;

  @IsOptional()
  @IsIn(FUEL_TYPES)
  fuelType?: string;

  /** Renewal reminders (ABA-827): `YYYY-MM-DD`, or null to clear. */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsDateString()
  nextInsuranceDate?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsDateString()
  nextInspectionDate?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsDateString()
  nextServiceDate?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  nextServiceOdometer?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(1)
  serviceIntervalKm?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  lastServiceKm?: number | null;
}

export class UpsertFuelLogDto {
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  liters: number;

  /** Absent or null = the reading is not known (ABA-1055). */
  @IsOptional()
  @IsInt()
  @Min(0)
  odometerKm?: number | null;

  @IsOptional()
  @IsBoolean()
  isFullTank?: boolean;
}

/** Put a sold car away; the sale is optional (an omitted field is kept, null clears). */
export class ArchiveVehicleDto {
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsDateString()
  soldAt?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999)
  salePrice?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsIn([...SUPPORTED_RATE_CURRENCIES])
  saleCurrencyCode?: string | null;
}

/** Move a vehicle to another account the caller can edit (ABA-801). */
export class MoveVehicleDto {
  @IsString()
  @IsNotEmpty()
  targetAccountId: string;
}

/** A non-fuel cost on one expense (ABA-803). */
export class SetVehicleCostDto {
  @IsIn(VEHICLE_COST_KINDS)
  kind: string;
}

export class VehicleCategoryRuleDto {
  @IsString()
  @IsNotEmpty()
  categoryId: string;

  @IsIn(VEHICLE_COST_KINDS)
  kind: string;
}

/** The vehicle's category rules: categories (PK or clientId) whose expenses are its costs (ABA-803). */
export class SetVehicleCategoryRulesDto {
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => VehicleCategoryRuleDto)
  rules: VehicleCategoryRuleDto[];
}

/** Many expenses as one kind of cost of a vehicle, from the transactions list (ABA-805). */
export class BulkVehicleCostDto {
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  expenseIds: string[];

  @IsIn(VEHICLE_COST_KINDS)
  kind: string;
}
