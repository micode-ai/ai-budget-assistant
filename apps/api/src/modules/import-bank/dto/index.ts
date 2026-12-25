import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsNumber, IsObject, IsOptional, IsString, MaxLength, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { ImportRowKind, ColumnMapping, PaymentMethod, ImportSkipReason } from '@budget/shared-types';
import { PARSERS } from '../parsers/registry';

export class ImportRowDto {
  @IsNumber()
  idx: number;

  @IsString()
  kind: ImportRowKind;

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
  matchedExpenseId?: string;

  @IsOptional()
  @IsBoolean()
  possibleMerge?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mergeCandidateIds?: string[];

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

  // Echoed back from the preview; the commit does not act on it.
  @IsOptional()
  @IsIn(['card_bill_payment', 'savings_movement'])
  skipReason?: ImportSkipReason;

  // The next three are echoed back from the preview (an older client sends its rows whole).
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

  @IsOptional()
  @IsString()
  categoryId?: string;
}

export class OwnTransferPairBodyDto {
  @IsNumber()
  rowIdx: number;

  @IsString()
  counterpartId: string;
}

export class SaveMappingDto {
  @IsString()
  name: string;
}

export class BankImportCommitBodyDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportRowDto)
  rows: ImportRowDto[];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  importGroupId?: string;

  // Own-account transfer pairs the user accepted; re-validated server-side.
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OwnTransferPairBodyDto)
  transferPairs?: OwnTransferPairBodyDto[];

  @IsOptional()
  @IsBoolean()
  markCleared?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20_000)
  @IsString({ each: true })
  confirmedExpenseIds?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => SaveMappingDto)
  saveMapping?: SaveMappingDto;

  // Derived from the registry: a hand-written list missed monefy/wallet/
  // moneymanager when those parsers were added, so a commit naming one would
  // have been rejected with a 400.
  @IsOptional()
  // Wise has its own preview but commits here (ABA-1040).
  @IsIn([...PARSERS.map((p) => p.id), 'wise'])
  bankId?: string;

  @IsOptional()
  @IsString()
  headerFingerprint?: string;

  @IsOptional()
  @IsObject()
  mapping?: ColumnMapping;

  @IsOptional()
  @IsString()
  delimiter?: string;

  @IsOptional()
  @IsString()
  encoding?: string;

  @IsOptional()
  @IsIn(['polish', 'standard'])
  amountFormat?: 'polish' | 'standard';

  @IsOptional()
  @IsIn(['auto', 'DD.MM.YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD'])
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}

export class CreateMappingBodyDto {
  @IsString()
  name: string;

  @IsString()
  headerFingerprint: string;

  @IsOptional()
  @IsString()
  bankId?: string;

  @IsObject()
  mapping: ColumnMapping;

  @IsOptional()
  @IsString()
  delimiter?: string;

  @IsOptional()
  @IsString()
  encoding?: string;

  @IsOptional()
  @IsIn(['polish', 'standard'])
  amountFormat?: 'polish' | 'standard';

  @IsOptional()
  @IsIn(['auto', 'DD.MM.YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD'])
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}

export class RequestBankBodyDto {
  @IsString()
  bankName: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
