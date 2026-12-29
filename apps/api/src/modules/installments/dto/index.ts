import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  ValidateIf,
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

export const SERVICE_KINDS = [
  'electricity', 'gas', 'water', 'heating', 'internet', 'phone', 'waste', 'rent', 'insurance', 'other',
] as const;

export class CreateInstallmentPaymentDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100_000_000)
  amount: number;

  @Matches(DATE_ONLY)
  dueDate: string;

  /** Paid before the plan was entered: marked paid, no expense is booked. */
  @IsOptional()
  @IsBoolean()
  paid?: boolean;
}

/** Either an even split (total, count, first date) or `payments`, a schedule given row by row. */
export class CreateInstallmentPlanDto {
  @IsString()
  @Length(1, 120)
  name: string;

  @ValidateIf((o: CreateInstallmentPlanDto) => !o.payments)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.02)
  @Max(1_000_000_000)
  totalAmount?: number;

  @IsString()
  @Length(3, 3)
  currencyCode: string;

  @ValidateIf((o: CreateInstallmentPlanDto) => !o.payments)
  @IsInt()
  @Min(2)
  @Max(120)
  paymentCount?: number;

  @ValidateIf((o: CreateInstallmentPlanDto) => !o.payments)
  @IsIn(['week', 'month'])
  intervalUnit?: 'week' | 'month';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  intervalCount?: number;

  @ValidateIf((o: CreateInstallmentPlanDto) => !o.payments)
  @Matches(DATE_ONLY)
  firstDueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  categoryId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(120)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CreateInstallmentPaymentDto)
  payments?: CreateInstallmentPaymentDto[];

  @IsOptional()
  @IsIn(SERVICE_KINDS)
  service?: (typeof SERVICE_KINDS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(60)
  propertyLabel?: string;
}

export class PayInstallmentDto {
  @IsOptional()
  @Matches(DATE_ONLY)
  date?: string;

  /** Links an expense that is already recorded instead of booking one. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  expenseId?: string;
}

export class LinkInstallmentPaymentDto {
  @IsString()
  @MaxLength(64)
  paymentId: string;

  @IsString()
  @MaxLength(64)
  expenseId: string;
}

export class LinkInstallmentPaymentsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(120)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LinkInstallmentPaymentDto)
  links: LinkInstallmentPaymentDto[];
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
  @IsIn(SERVICE_KINDS)
  service?: (typeof SERVICE_KINDS)[number];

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
