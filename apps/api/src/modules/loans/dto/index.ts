import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const RATE_TYPES = ['fixed', 'variable'] as const;
type RateType = (typeof RATE_TYPES)[number];

/** A calendar day: rules out week dates and timestamps that the service would mis-read. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 999_999_999_999;
const KEEP = ['term', 'instalment'] as const;
const MAX_RATE_CHANGES = 100;
const MAX_OVERPAYMENTS = 100;

export class LoanRateChangeDto {
  @Matches(DAY)
  @IsDateString({ strict: true })
  date: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  annualRate: number;

  @IsIn(KEEP)
  keep: (typeof KEEP)[number];
}

export class LoanOverpaymentDto {
  @Matches(DAY)
  @IsDateString({ strict: true })
  date: string;

  @IsNumber()
  @Min(0.01)
  @Max(MAX_AMOUNT)
  amount: number;

  @IsIn(KEEP)
  keep: (typeof KEEP)[number];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  expenseId?: string | null;
}

export class OverpaymentCandidatesQueryDto {
  @Matches(DAY)
  @IsDateString({ strict: true })
  date: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  @Max(MAX_AMOUNT)
  amount: number;
}

export class CreateLoanDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  name: string;

  @IsNumber()
  @Min(0.01)
  @Max(MAX_AMOUNT)
  principal: number;

  @IsString()
  @MaxLength(10)
  currencyCode: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  annualRate: number;

  @IsInt()
  @Min(1)
  @Max(600)
  termMonths: number;

  @Matches(DAY)
  @IsDateString({ strict: true })
  startDate: string;

  @IsInt()
  @Min(1)
  @Max(31)
  paymentDay: number;

  @IsOptional()
  @IsIn(RATE_TYPES)
  rateType?: RateType;

  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMaxSize(MAX_RATE_CHANGES)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LoanRateChangeDto)
  rateChanges?: LoanRateChangeDto[];

  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMaxSize(MAX_OVERPAYMENTS)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LoanOverpaymentDto)
  overpayments?: LoanOverpaymentDto[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  matchText?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(MAX_AMOUNT)
  balanceOverride?: number | null;

  @IsOptional()
  @Matches(DAY)
  @IsDateString({ strict: true })
  balanceAsOf?: string | null;
}

/** Every field optional, but a required column can't be nulled. */
export class UpdateLoanDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  name?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(0.01)
  @Max(MAX_AMOUNT)
  principal?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(10)
  currencyCode?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(0)
  @Max(100)
  annualRate?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(1)
  @Max(600)
  termMonths?: number;

  @ValidateIf((_, v) => v !== undefined)
  @Matches(DAY)
  @IsDateString({ strict: true })
  startDate?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(1)
  @Max(31)
  paymentDay?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsIn(RATE_TYPES)
  rateType?: RateType;

  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMaxSize(MAX_RATE_CHANGES)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LoanRateChangeDto)
  rateChanges?: LoanRateChangeDto[];

  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMaxSize(MAX_OVERPAYMENTS)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LoanOverpaymentDto)
  overpayments?: LoanOverpaymentDto[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  matchText?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(MAX_AMOUNT)
  balanceOverride?: number | null;

  @IsOptional()
  @Matches(DAY)
  @IsDateString({ strict: true })
  balanceAsOf?: string | null;
}
