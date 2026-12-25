import { IsArray, IsBoolean, IsIn, IsNumber, IsObject, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import type { WiseImportRowKind, PaymentMethod } from '@budget/shared-types';

export class WiseImportRowDto {
  @IsNumber()
  idx: number;

  @IsString()
  kind: WiseImportRowKind;

  @IsString()
  date: string;

  @IsNumber()
  amount: number;

  @IsString()
  currencyCode: string;

  @IsString()
  description: string;

  @IsOptional()
  @IsString()
  merchant?: string;

  @IsString()
  externalRef: string;

  @IsOptional()
  @IsString()
  suggestedCategoryName?: string;

  @IsBoolean()
  alreadyImported: boolean;

  @IsOptional()
  @IsString()
  fxFromCurrency?: string;

  @IsOptional()
  @IsNumber()
  fxFromAmount?: number;

  @IsOptional()
  @IsString()
  fxToCurrency?: string;

  @IsOptional()
  @IsNumber()
  fxToAmount?: number;

  @IsOptional()
  @IsNumber()
  fxRate?: number;

  @IsOptional()
  @IsIn(['cash', 'card', 'transfer', 'other'])
  paymentMethod?: PaymentMethod | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  paymentCard?: string | null;

  // Echoed back from the preview by older apps, which send its rows whole.
  @IsOptional()
  @IsString()
  suggestedAccountId?: string;

  @IsOptional()
  @IsObject()
  categorySuggestions?: Record<string, string>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  duplicateAccountIds?: string[];
}

export class WiseImportCommitDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WiseImportRowDto)
  rows: WiseImportRowDto[];
}
