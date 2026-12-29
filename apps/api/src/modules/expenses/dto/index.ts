import {
  ValidateIf,
  IsString,
  IsNumber,
  IsOptional,
  IsUUID,
  IsDateString,
  IsBoolean,
  IsArray,
  IsIn,
  Min,
  Max,
  MaxLength,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  Matches,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import type { ShareType, ExpenseShareDto } from '@budget/shared-types';
import {
  RECEIPT_EXTRA_PARTS_MAX,
  RECEIPT_PART_MAX_BASE64_CHARS,
  RECEIPT_PART_MIME_TYPES,
  RECEIPT_PARTS_MAX_TOTAL,
} from '../receipt-parts.util';

class LocationDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @IsOptional()
  @IsString()
  name?: string;
}

export class CreateExpenseItemDto {
  @IsString()
  description: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  canonicalName?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @IsNumber()
  @Min(0)
  totalPrice: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  lineDiscount?: number;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsString()
  categoryId?: string;

  /**
   * The expense's new total after this line change (ABA-886). Applied in the
   * SAME transaction as the line, so the category split is rebuilt once against
   * the final pair instead of against a half-applied one. Absolute, not a
   * delta: a retried request cannot add the line's price twice.
   */
  @IsOptional()
  @IsNumber()
  @Min(0)
  expenseAmount?: number;
}

export class UpdateExpenseItemDto {
  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  lineDiscount?: number;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  /**
   * The expense's new total after this line change (ABA-886). Applied in the
   * SAME transaction as the line, so the category split is rebuilt once against
   * the final pair instead of against a half-applied one. Absolute, not a
   * delta: a retried request cannot add the line's price twice.
   */
  @IsOptional()
  @IsNumber()
  @Min(0)
  expenseAmount?: number;
}

export class SaveReceiptImageDto {
  @IsString()
  imageBase64: string;

  @IsOptional()
  @IsString()
  mimeType?: string;
}

/** One photo of a (long) receipt. Image types only — a PDF cannot be a part. */
export class ReceiptImagePartDto {
  @IsString()
  @MaxLength(RECEIPT_PART_MAX_BASE64_CHARS)
  imageBase64: string;

  @IsString()
  @IsIn(RECEIPT_PART_MIME_TYPES)
  mimeType: string;
}

/** `PUT /expenses/:id/receipt-parts` — the whole receipt, top to bottom (part 1 first). */
export class SaveReceiptPartsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(RECEIPT_PARTS_MAX_TOTAL)
  @ValidateNested({ each: true })
  @Type(() => ReceiptImagePartDto)
  parts: ReceiptImagePartDto[];
}

class CreateExpenseSplitDto {
  @IsString()
  categoryId: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  percentage: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

/** Percentages are recomputed from the amounts, so the bound only keeps the column from overflowing. */
class SetExpenseSplitDto {
  @IsString()
  categoryId: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsNumber()
  @Min(0)
  @Max(999.99)
  percentage: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

/** Body for `POST /expenses/:id/splits`. An empty list removes the split. */
export class SetExpenseSplitsDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SetExpenseSplitDto)
  splits: SetExpenseSplitDto[];
}

export class CreateExpenseDto {
  @IsUUID()
  localId: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  depositAmount?: number;

  /** Tip / service charge included in `amount` (ABA-957). */
  @IsOptional()
  @IsNumber()
  @Min(0)
  tipAmount?: number;

  /** How it was paid (ABA-959). */
  @IsOptional()
  @IsIn(['cash', 'card', 'transfer', 'other'])
  paymentMethod?: string;

  /** Free-text card label, only with paymentMethod = card (ABA-959). */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  paymentCard?: string;

  /** "Worth it?" rating; `null` on update clears it. */
  @IsOptional()
  @IsBoolean()
  worthIt?: boolean | null;

  @IsOptional()
  @IsBoolean()
  isCleared?: boolean;

  /** Details visible to the author only; the amount still counts (shared accounts). */
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  /** `YYYY-MM-DD` on which a private expense opens itself; `null` clears it. */
  @IsOptional()
  @IsDateString()
  privateUntil?: string | null;

  @IsString()
  currencyCode: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  /**
   * The category's name, as a fallback for `categoryId` only. A current client
   * sends the id first and this beside it, so a category that has not reached
   * the server yet still resolves; an id that does resolve always wins.
   */
  @IsOptional()
  @IsString()
  categoryName?: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  time?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocationDto)
  location?: LocationDto;

  @IsString()
  source: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateExpenseItemDto)
  items?: CreateExpenseItemDto[];

  @IsOptional()
  @IsString()
  receiptImageBase64?: string;

  @IsOptional()
  @IsString()
  receiptMimeType?: string;

  /** Parts 2..N of a long receipt (part 1 is `receiptImageBase64`), top to bottom. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(RECEIPT_EXTRA_PARTS_MAX)
  @ValidateNested({ each: true })
  @Type(() => ReceiptImagePartDto)
  receiptImageParts?: ReceiptImagePartDto[];

  /** SHA-256 hex of the scanned receipt file (from the scan response); lets a
   *  later upload of the same file be flagged before OCR (ABA-603). */
  @IsOptional()
  @Matches(/^[0-9a-f]{64}$/)
  receiptFingerprint?: string;

  /** Server-signed scan token from the scan response (ABA-642). Verified, never
   *  stored; only the first push carries it. Without a valid one the receipt
   *  does not contribute to the community price map. */
  @IsOptional()
  @IsString()
  @MaxLength(8192)
  scanAttestation?: string;

  /** Receipt scans only: the bank-captured expense (notification/import) this
   *  receipt replaces — merged into the new row after the create. */
  @IsOptional()
  @IsString()
  mergeWithExpenseId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  tagIds?: string[];

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  merchant?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateExpenseSplitDto)
  splits?: CreateExpenseSplitDto[];

  @IsOptional()
  @IsBoolean()
  isRecurring?: boolean;

  @IsOptional()
  @IsUUID()
  recurringId?: string;

  @IsOptional()
  @IsString()
  recurringPeriod?: string;

  /** Last day of the series (`YYYY-MM-DD`, inclusive); `null` = never ends. */
  @IsOptional()
  @IsDateString()
  recurringEndsOn?: string | null;

  @IsOptional()
  @IsBoolean()
  isDebt?: boolean;

  @IsOptional()
  @IsBoolean()
  isDebtRepayment?: boolean;

  @IsOptional()
  @IsString()
  debtContactName?: string;

  @IsOptional()
  @IsDateString()
  debtDueDate?: string;

  @IsOptional()
  @IsUUID()
  relatedDebtIncomeId?: string;

  @IsOptional()
  @IsString()
  encryptedPayload?: string;

  @IsOptional()
  @IsNumber()
  encryptionKeyVersion?: number;

  @IsOptional()
  @IsString()
  externalRef?: string;

  @IsOptional()
  @IsIn(['equal', 'exact', 'percentage', 'shares'])
  splitType?: ShareType;

  @IsOptional()
  @IsArray()
  shares?: ExpenseShareDto[];

  @IsOptional()
  @IsUUID()
  paidByUserId?: string;
}

export class UpdateExpenseDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  depositAmount?: number;

  /** Tip / service charge included in `amount` (ABA-957). */
  @IsOptional()
  @IsNumber()
  @Min(0)
  tipAmount?: number;

  /** How it was paid (ABA-959). */
  @IsOptional()
  @IsIn(['cash', 'card', 'transfer', 'other'])
  paymentMethod?: string;

  /** Free-text card label, only with paymentMethod = card (ABA-959). */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  paymentCard?: string;

  /** "Worth it?" rating; `null` on update clears it. */
  @IsOptional()
  @IsBoolean()
  worthIt?: boolean | null;

  @IsOptional()
  @IsBoolean()
  isCleared?: boolean;

  /** Details visible to the author only; the amount still counts (shared accounts). */
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  /** `YYYY-MM-DD` on which a private expense opens itself; `null` clears it. */
  @IsOptional()
  @IsDateString()
  privateUntil?: string | null;

  @IsOptional()
  @IsString()
  currencyCode?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  time?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocationDto)
  location?: LocationDto | null;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  tagIds?: string[];

  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  merchant?: string | null;

  @IsOptional()
  @IsBoolean()
  isRecurring?: boolean;

  @IsOptional()
  @IsUUID()
  recurringId?: string;

  @IsOptional()
  @IsString()
  recurringPeriod?: string;

  /** Last day of the series (`YYYY-MM-DD`, inclusive); `null` = never ends. */
  @IsOptional()
  @IsDateString()
  recurringEndsOn?: string | null;

  @IsOptional()
  @IsBoolean()
  isDebt?: boolean;

  @IsOptional()
  @IsBoolean()
  isDebtRepayment?: boolean;

  @IsOptional()
  @IsString()
  debtContactName?: string;

  @IsOptional()
  @IsDateString()
  debtDueDate?: string;

  @IsOptional()
  @IsUUID()
  relatedDebtIncomeId?: string;

  @IsOptional()
  @IsString()
  encryptedPayload?: string;

  @IsOptional()
  @IsNumber()
  encryptionKeyVersion?: number;

  @IsOptional()
  @IsIn(['equal', 'exact', 'percentage', 'shares'])
  splitType?: ShareType;

  @IsOptional()
  @IsArray()
  shares?: ExpenseShareDto[];

  @IsOptional()
  @IsUUID()
  paidByUserId?: string | null;
}

export class ExpenseFiltersDto {
  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber()
  @Min(1)
  @Max(10000)
  limit?: number;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true')
  isDebt?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true')
  isDebtRepayment?: boolean;
}

class MergeExpensesFieldChoicesDto {
  @IsOptional()
  @IsBoolean()
  merchant?: boolean;

  @IsOptional()
  @IsBoolean()
  notes?: boolean;

  @IsOptional()
  @IsBoolean()
  categoryId?: boolean;

  @IsOptional()
  @IsBoolean()
  projectId?: boolean;

  @IsOptional()
  @IsBoolean()
  tagIds?: boolean;

  @IsOptional()
  @IsBoolean()
  receiptImage?: boolean;
}

export class MergeExpensesDto {
  @IsString()
  keepId: string;

  @IsString()
  mergeId: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => MergeExpensesFieldChoicesDto)
  fieldChoices?: MergeExpensesFieldChoicesDto;
}

export class MoveExpenseDto {
  @IsUUID()
  targetAccountId: string;
}

export class BulkUpdateExpensesDto {
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  ids: string[];

  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagIds?: string[];

  /** Server PK or clientId of a project; `null` removes the rows from their project. */
  @IsOptional()
  @IsString()
  projectId?: string | null;

  @IsOptional()
  @IsBoolean()
  isDeleted?: boolean;
}

/**
 * Body for `PATCH /expenses/cleared` — tick (or untick) exactly the rows the user saw (ABA-944).
 * Ids, not a date: the list is usually filtered, and a date bound would tick rows of every
 * other category and month that the user never compared with the bank.
 */
export class MarkClearedDto {
  @IsArray()
  @ArrayMaxSize(5000)
  @IsString({ each: true })
  ids: string[];

  @IsOptional()
  @IsBoolean()
  cleared?: boolean;
}

/** Query for `GET /expenses/receipts` — the receipt vault (ABA receipt-vault). */
export class ReceiptVaultFiltersDto {
  /** Export only: also pack the caller's own income documents (date range applies, nothing else). */
  @IsOptional()
  @IsIn(['true', 'false'])
  includeIncome?: string;

  @IsOptional()
  @IsString()
  search?: string;

  /** Exact merchant, case-insensitive — picked from `GET /expenses/receipts/merchants`. */
  @IsOptional()
  @IsString()
  merchant?: string;

  /** The server PK or the device's own id (`Category.clientId`) — both resolve. */
  @IsOptional()
  @IsString()
  categoryId?: string;

  /** For a seeded `default-*` category the device has no server id for: matched by name. */
  @IsOptional()
  @IsString()
  categoryName?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @Transform(({ value }) => parseFloat(value))
  @IsNumber()
  @Min(0)
  minAmount?: number;

  @IsOptional()
  @Transform(({ value }) => parseFloat(value))
  @IsNumber()
  @Min(0)
  maxAmount?: number;

  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber()
  @Min(1)
  @Max(60)
  limit?: number;
}

export class WorthItSummaryQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

export class WorthItCheckInQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(10)
  limit?: number;
}

export class SetRecurringEndDto {
  /** `YYYY-MM-DD`, inclusive; `null` removes the end. */
  @ValidateIf((o) => o.endsOn !== null)
  @IsDateString()
  endsOn!: string | null;
}
