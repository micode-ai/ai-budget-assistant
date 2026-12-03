import {
  IsIn,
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
