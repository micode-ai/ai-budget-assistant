import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  ValidateNested,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CreateInstallmentPlanDto {
  @IsString()
  @Length(1, 120)
  name: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.02)
  @Max(1_000_000_000)
  totalAmount: number;

  @IsString()
  @Length(3, 3)
  currencyCode: string;

  @IsInt()
  @Min(2)
  @Max(120)
  paymentCount: number;

  @IsIn(['week', 'month'])
  intervalUnit: 'week' | 'month';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  intervalCount?: number;

  @Matches(DATE_ONLY)
  firstDueDate: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  categoryId?: string;
}

export class PayInstallmentDto {
  @IsOptional()
  @Matches(DATE_ONLY)
  date?: string;
}

export class PayOffInstallmentDto {
  /** Money that left the account; ignored when `expenseId` links an existing expense. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000_000)
  amount: number;

  @IsOptional()
  @Matches(DATE_ONLY)
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  expenseId?: string;
}

export class PayoffCandidatesQueryDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000_000)
  amount: number;

  @Matches(DATE_ONLY)
  date: string;
}

export class UpdateInstallmentPaymentDto {
  @IsString()
  @MaxLength(64)
  id: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000_000)
  amount: number;

  @Matches(DATE_ONLY)
  dueDate: string;
}

export class UpdateInstallmentPlanDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  /** `null` clears the category; absent keeps it. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  categoryId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(120)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => UpdateInstallmentPaymentDto)
  payments?: UpdateInstallmentPaymentDto[];
}

export class UndoInstallmentPaymentDto {
  @IsBoolean()
  removeExpense: boolean;
}
