import { IsBoolean, IsIn, IsISO8601, IsNumber, IsObject, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { SERVICE_KINDS } from '../../installments/dto';

export const UTILITY_KINDS = ['electricity', 'gas', 'water', 'heating'] as const;
export const UTILITY_UNITS = ['kwh', 'm3', 'gj'] as const;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_METER = 10_000_000_000;

export class SetBillServiceDto {
  @IsString()
  @MaxLength(64)
  expenseId: string;

  /** `none` = not a bill; `null` = decide by the name again. */
  @ValidateIf((o: SetBillServiceDto) => o.service !== null)
  @IsIn([...SERVICE_KINDS, 'none'])
  service: string | null;
}

export class UpsertUtilityReadingDto {
  @IsIn(UTILITY_KINDS)
  kind: (typeof UTILITY_KINDS)[number];

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  consumption: number;

  @IsIn(UTILITY_UNITS)
  unit: (typeof UTILITY_UNITS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(60)
  propertyLabel?: string | null;

  /** Bill details: absent keeps the stored value, null clears it. */
  @IsOptional()
  @Matches(DATE_ONLY)
  @IsISO8601({ strict: true })
  periodStart?: string | null;

  @IsOptional()
  @Matches(DATE_ONLY)
  @IsISO8601({ strict: true })
  periodEnd?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(MAX_METER)
  meterFrom?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(MAX_METER)
  meterTo?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  fixedCost?: number | null;

  /** Checked field by field in `normalizeBillDetails`. */
  @IsOptional()
  @IsObject()
  bill?: Record<string, unknown> | null;
}

/** A document or the scanned receipt already stored with an expense, or a file sent only to be read (not stored). */
export class ReadUtilityDocumentDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  expenseId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  documentId?: string;

  /** With `expenseId`: read the expense's own receipt image. */
  @IsOptional()
  @IsBoolean()
  receipt?: boolean;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  mimeType?: string;

  /** Size and type are checked by `decodeExpenseDocument`. */
  @IsOptional()
  @IsString()
  dataBase64?: string;
}
