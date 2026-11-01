import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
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
