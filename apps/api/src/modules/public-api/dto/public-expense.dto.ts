import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidateIf,
  ValidateNested,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Public `/public/v1` request and response shapes. These are deliberately separate from the
 * internal `modules/expenses/dto` classes, so the app's DTOs can change without breaking
 * integrators (spec section 5). JSON is snake_case; amounts are decimal strings.
 */

// ── shared helpers ──────────────────────────────────────────────────────────

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date written `YYYY-MM-DD` (rejects `2026-02-30`, datetimes, other formats). */
export function isDateOnly(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = DATE_ONLY.exec(value);
  if (!m) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

@ValidatorConstraint({ name: 'isDateOnly', async: false })
export class IsDateOnlyConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return isDateOnly(value);
  }
  defaultMessage(args?: ValidationArguments): string {
    return `${args?.property ?? 'value'} must be a date in YYYY-MM-DD format`;
  }
}

// ── query ───────────────────────────────────────────────────────────────────

export const PUBLIC_EXPENSES_DEFAULT_LIMIT = 50;
export const PUBLIC_EXPENSES_MAX_LIMIT = 200;

/** `GET /public/v1/expenses` query. Unknown params are refused by the global pipe (`validation_failed`). */
export class ListPublicExpensesQueryDto {
  /** Inclusive, `YYYY-MM-DD`. */
  @IsOptional()
  @Validate(IsDateOnlyConstraint)
  date_from?: string;

  /** Inclusive, `YYYY-MM-DD`. */
  @IsOptional()
  @Validate(IsDateOnlyConstraint)
  date_to?: string;

  /** The expense's own category (`category_id`); category splits are not searched. */
  @IsOptional()
  @IsUUID('all')
  category_id?: string;

  /** Case-insensitive "contains" on the merchant. */
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  merchant?: string;

  @IsOptional()
  @IsUUID('all')
  project_id?: string;

  /** Case-insensitive "contains" on the description or the notes (the same fields the app's own search covers). */
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  search?: string;

  /** 1–200, default 50. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PUBLIC_EXPENSES_MAX_LIMIT)
  limit?: number;

  /** `next_cursor` of the previous page, unchanged. */
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  cursor?: string;
}

export const PUBLIC_CHANGES_DEFAULT_LIMIT = 200;
export const PUBLIC_CHANGES_MAX_LIMIT = 500;

/** `GET /public/v1/expenses/changes` query. */
export class ListPublicExpenseChangesQueryDto {
  /** 1–500, default 200. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PUBLIC_CHANGES_MAX_LIMIT)
  limit?: number;

  /** `next_cursor` of the previous page, unchanged; omitted = from the beginning. */
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  cursor?: string;
}

// ── write bodies ────────────────────────────────────────────────────────────

/**
 * Money: a decimal string, at most two decimal places and ten integer digits — the
 * `Decimal(12, 2)` columns the values land in. `> 0` is checked separately where it applies.
 */
const MONEY = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;
/** Quantity: `Decimal(10, 3)` — at most three decimal places and seven integer digits. */
const QUANTITY = /^(0|[1-9]\d{0,6})(\.\d{1,3})?$/;
const CURRENCY = /^[A-Z]{3}$/;
const TIME_HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const PUBLIC_DESCRIPTION_MAX = 500;
export const PUBLIC_NOTES_MAX = 2000;
/** Same cap as the app's own `CreateExpenseDto.merchant`. */
export const PUBLIC_MERCHANT_MAX = 120;
export const PUBLIC_LOCATION_NAME_MAX = 200;
export const PUBLIC_TAGS_MAX = 50;
export const PUBLIC_ITEMS_MAX = 500;

/**
 * Amounts are decimal STRINGS. The global pipe runs with `enableImplicitConversion`, which would
 * quietly turn a JSON number into a string and accept it; this keeps the raw JSON value so a
 * number fails `IsString` instead of being accepted after a float round-trip.
 */
const RawValue = () => Transform(({ obj, key }) => (obj as Record<string, unknown>)[key]);

@ValidatorConstraint({ name: 'isPositiveDecimal', async: false })
export class IsPositiveDecimalConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && Number(value) > 0;
  }
  defaultMessage(args?: ValidationArguments): string {
    return `${args?.property ?? 'value'} must be greater than 0`;
  }
}

/** `undefined` skips validation; `null` is validated (and refused) — for fields that cannot be cleared. */
const NotNullIfPresent = () => ValidateIf((_o, v) => v !== undefined);

export class PublicLocationInput {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_LOCATION_NAME_MAX)
  name?: string | null;
}

export class PublicExpenseItemInput {
  @IsString()
  @MinLength(1)
  @MaxLength(PUBLIC_DESCRIPTION_MAX)
  description!: string;

  /** Decimal string, up to three places, > 0. Default `"1"`. */
  @IsOptional()
  @RawValue()
  @IsString()
  @Matches(QUANTITY, { message: 'quantity must be a decimal string with at most 3 decimal places' })
  @Validate(IsPositiveDecimalConstraint)
  quantity?: string;

  /** Decimal string, up to two places, >= 0. Default `"0"`. */
  @IsOptional()
  @RawValue()
  @IsString()
  @Matches(MONEY, { message: 'unit_price must be a decimal string with at most 2 decimal places' })
  unit_price?: string;

  /** Decimal string, up to two places, >= 0. */
  @RawValue()
  @IsString()
  @Matches(MONEY, { message: 'total_price must be a decimal string with at most 2 decimal places' })
  total_price!: string;
}

/**
 * `POST /public/v1/expenses`. Anything not listed — debt, recurring, category split, trip payer,
 * receipt, source — is refused by the global pipe (`forbidNonWhitelisted` → `validation_failed`).
 */
export class PublicExpenseCreateDto {
  /** Decimal string, > 0, at most two decimal places, e.g. `"12.50"`. */
  @RawValue()
  @IsString()
  @Matches(MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' })
  @Validate(IsPositiveDecimalConstraint)
  amount!: string;

  /** ISO 4217, upper case. Default: the account's base currency. */
  @IsOptional()
  @IsString()
  @Matches(CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' })
  currency?: string;

  /** `YYYY-MM-DD` */
  @Validate(IsDateOnlyConstraint)
  date!: string;

  /** `HH:mm` (24-hour). */
  @IsOptional()
  @IsString()
  @Matches(TIME_HH_MM, { message: 'time must be HH:mm' })
  time?: string;

  /** One of the account's live expense categories (`GET /categories`). */
  @IsOptional()
  @IsUUID('all')
  category_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_DESCRIPTION_MAX)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_MERCHANT_MAX)
  merchant?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_NOTES_MAX)
  notes?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PublicLocationInput)
  location?: PublicLocationInput;

  /** The account's live tags. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PUBLIC_TAGS_MAX)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  tag_ids?: string[];

  /** One of the account's live projects. */
  @IsOptional()
  @IsUUID('all')
  project_id?: string;

  /** Receipt line items. Create only — a PATCH cannot carry them. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PUBLIC_ITEMS_MAX)
  @ValidateNested({ each: true })
  @Type(() => PublicExpenseItemInput)
  items?: PublicExpenseItemInput[];
}

/**
 * `PATCH /public/v1/expenses/{id}` — every field optional; an absent field is left unchanged.
 * `null` clears a clearable field (`time`, `category_id`, `description`, `merchant`, `notes`,
 * `location`, `project_id`); `tag_ids: []` removes every tag. `amount`, `currency`, `date` and
 * `tag_ids` cannot be `null`. `items`, `source` and the creator are not writable.
 */
export class PublicExpenseUpdateDto {
  @NotNullIfPresent()
  @RawValue()
  @IsString()
  @Matches(MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' })
  @Validate(IsPositiveDecimalConstraint)
  amount?: string;

  @NotNullIfPresent()
  @IsString()
  @Matches(CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' })
  currency?: string;

  @NotNullIfPresent()
  @Validate(IsDateOnlyConstraint)
  date?: string;

  @IsOptional()
  @IsString()
  @Matches(TIME_HH_MM, { message: 'time must be HH:mm' })
  time?: string | null;

  @IsOptional()
  @IsUUID('all')
  category_id?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_DESCRIPTION_MAX)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_MERCHANT_MAX)
  merchant?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_NOTES_MAX)
  notes?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => PublicLocationInput)
  location?: PublicLocationInput | null;

  @NotNullIfPresent()
  @IsArray()
  @ArrayMaxSize(PUBLIC_TAGS_MAX)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  tag_ids?: string[];

  @IsOptional()
  @IsUUID('all')
  project_id?: string | null;
}

// ── responses ───────────────────────────────────────────────────────────────

export class PublicLocation {
  lat!: number;
  lng!: number;
  /** `null` when unset, or when the account is end-to-end encrypted (listed in `encrypted_fields`). */
  name!: string | null;
}

/** A tag or project. `name` is `null` at encryption tier 1 (listed in the expense's `encrypted_fields`). */
export class PublicRef {
  id!: string;
  name!: string | null;
}

export class PublicCategorySplit {
  category_id!: string;
  amount!: string;
}

export class PublicExpenseItem {
  id!: string;
  /** `null` at encryption tier 1 (`items.description` in the expense's `encrypted_fields`). */
  description!: string | null;
  /** Decimal string with three places, e.g. `"1.000"`. */
  quantity!: string;
  unit_price!: string;
  total_price!: string;
  line_discount!: string;
  category_id!: string | null;
}

/** `created_by_app.id` is the app's public `client_id`, so an integrator can recognise its own writes. */
export class PublicCreatedByApp {
  id!: string;
  name!: string;
}

export class PublicCreatedByUser {
  id!: string;
  name!: string;
}

export class PublicExpense {
  id!: string;
  /** Decimal string in the expense's own currency, never converted. */
  amount!: string;
  currency!: string;
  /** `YYYY-MM-DD` */
  date!: string;
  /** `HH:mm` as recorded, or `null`. */
  time!: string | null;
  category_id!: string | null;
  description!: string | null;
  merchant!: string | null;
  notes!: string | null;
  location!: PublicLocation | null;
  tags!: PublicRef[];
  project!: PublicRef | null;
  category_splits!: PublicCategorySplit[];
  /** Only on `GET /expenses/{id}` and the changes feed; absent from the list. */
  items?: PublicExpenseItem[];
  discount_amount!: string | null;
  deposit_amount!: string | null;
  is_debt!: boolean;
  is_debt_repayment!: boolean;
  is_split_receivable!: boolean;
  is_recurring!: boolean;
  source!: string;
  created_by_app!: PublicCreatedByApp | null;
  created_by_user!: PublicCreatedByUser;
  has_receipt!: boolean;
  /** Public names of the fields withheld because the account is end-to-end encrypted (tier 1). */
  encrypted_fields!: string[];
  /** ISO-8601 UTC */
  created_at!: string;
  /** ISO-8601 UTC */
  updated_at!: string;
}

export class PublicExpenseList {
  data!: PublicExpense[];
  next_cursor!: string | null;
  has_more!: boolean;
}

export class PublicExpenseUpsertChange {
  type!: 'upsert';
  /** The detail shape, with `items`. */
  expense!: PublicExpense;
}

export class PublicExpenseDeleteChange {
  type!: 'delete';
  id!: string;
  /** ISO-8601 UTC — when the expense was deleted or stopped being visible (became planned). */
  deleted_at!: string;
}

export class PublicExpenseChanges {
  changes!: Array<PublicExpenseUpsertChange | PublicExpenseDeleteChange>;
  /** Always present — on an empty page it equals the cursor sent. Store it and send it next time. */
  next_cursor!: string;
  has_more!: boolean;
}

export class PublicCategory {
  id!: string;
  /** `null` at encryption tier 1 (then `encrypted_fields` is `["name"]`). */
  name!: string | null;
  parent_id!: string | null;
  icon!: string | null;
  color!: string | null;
  type!: string;
  encrypted_fields!: string[];
}

export class PublicCategoryList {
  data!: PublicCategory[];
}

export class PublicAccountUser {
  id!: string;
  name!: string;
  base_currency!: string;
}

export class PublicAccount {
  id!: string;
  name!: string;
  type!: string;
  base_currency!: string;
  role!: string;
  encryption!: 'none' | 'text' | 'full';
  read_only!: boolean;
  user!: PublicAccountUser;
}
