import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsDateOnlyConstraint, PUBLIC_EXPENSES_DEFAULT_LIMIT, PUBLIC_EXPENSES_MAX_LIMIT, EX } from './public-expense.dto';
import { IsNotBeforeFromConstraint } from './public-income.dto';

/**
 * `/public/v1` shapes for the data first served to the MCP connector (ABA-989/990): receipt lines,
 * products and prices, tags, projects, debts, shopping lists and savings goals. The response classes
 * describe for the OpenAPI document exactly what the views in `public-read-extended.views.ts` and
 * `public-shopping-write.ts` return — the controllers return those values unchanged. Structure only
 * here; every description comes from `docs/texts.<lang>.ts`.
 */

export const EX_SHOPPING_LIST_ID = '4a6c8e0b-2d4f-4a1c-9e3b-5d7f9a1c3e5b';
export const EX_SHOPPING_ITEM_ID = '1e3a5c7d-9f0b-4d2e-8a4c-6e8f0a2c4d6f';
export const EX_DEBT_ID = 'b2d4f6a8-0c1e-4a3b-9d5f-7e9a1b3c5d7f';
export const EX_GOAL_ID = 'e5f7a9b1-3c5d-4e7f-8a0b-2c4d6e8f0a1b';

const DECIMAL = { type: String, pattern: '^-?\\d+(\\.\\d+)?$' } as const;
const DATE = { type: String, format: 'date' } as const;

/**
 * A boolean query flag: exactly `true` or `false`. Reads the RAW value — the global pipe's implicit
 * conversion would turn the string `"false"` into `true` — and leaves anything else as a string,
 * so `@IsBoolean()` refuses it (`400 validation_failed`).
 */
const QueryFlag = () =>
  Transform(({ obj, key }) => {
    const raw = (obj as Record<string, unknown>)[key];
    if (raw === 'true' || raw === true) return true;
    if (raw === 'false' || raw === false) return false;
    return raw;
  });

const Trimmed = () => Transform(({ obj, key }) => {
  const raw = (obj as Record<string, unknown>)[key];
  return typeof raw === 'string' ? raw.trim() : raw;
});

// ── queries ─────────────────────────────────────────────────────────────────

/** `GET /public/v1/receipt-items`. */
export class SearchPublicReceiptItemsQueryDto {
  @ApiProperty({ type: String, minLength: 2, maxLength: 100, example: 'butter' })
  @Trimmed()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  search!: string;

  @ApiPropertyOptional({ ...DATE, example: '2026-01-01' })
  @IsOptional()
  @Validate(IsDateOnlyConstraint)
  date_from?: string;

  @ApiPropertyOptional({ ...DATE, example: '2026-12-31' })
  @IsOptional()
  @Validate(IsDateOnlyConstraint)
  @Validate(IsNotBeforeFromConstraint)
  date_to?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: PUBLIC_EXPENSES_MAX_LIMIT, default: PUBLIC_EXPENSES_DEFAULT_LIMIT, example: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PUBLIC_EXPENSES_MAX_LIMIT)
  limit?: number;

  @ApiPropertyOptional({ type: String, maxLength: 1024, example: EX.cursor })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  cursor?: string;
}

/** `GET /public/v1/products`. */
export class ListPublicProductsQueryDto {
  @ApiPropertyOptional({ type: String, minLength: 1, maxLength: 100, example: 'milk' })
  @IsOptional()
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  search?: string;
}

/** `GET /public/v1/products/price-history`. */
export class GetPublicProductPriceHistoryQueryDto {
  @ApiProperty({ type: String, minLength: 1, maxLength: 200, example: 'milk 3.2%' })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  product!: string;
}

export class ListPublicProjectsQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @QueryFlag()
  @IsBoolean()
  include_archived?: boolean;
}

export class ListPublicDebtsQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @QueryFlag()
  @IsBoolean()
  include_paid?: boolean;
}

export class ListPublicShoppingListsQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @QueryFlag()
  @IsBoolean()
  include_archived?: boolean;
}

export class ListPublicSavingsGoalsQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @QueryFlag()
  @IsBoolean()
  include_closed?: boolean;
}

// ── shopping-list bodies ────────────────────────────────────────────────────

export class PublicShoppingItemInput {
  @ApiProperty({ type: String, minLength: 1, maxLength: 120, example: 'Butter' })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label!: string;

  @ApiPropertyOptional({ type: Number, exclusiveMinimum: true, minimum: 0, maximum: 9999, default: 1, example: 2 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.000001)
  @Max(9999)
  quantity?: number;

  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 9_999_999, example: 7.99 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(9_999_999)
  unit_price?: number;

  @ApiPropertyOptional({ type: String, maxLength: 500, example: 'The unsalted one' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({ type: String, format: 'uri', maxLength: 2048, example: 'https://shop.example/butter' })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  link?: string;

  @ApiPropertyOptional({ type: String, format: 'uri', maxLength: 2048, example: 'https://shop.example/butter.jpg' })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  photo_url?: string;
}

/** `POST /public/v1/shopping-lists`. */
export class PublicShoppingListCreateDto {
  @ApiProperty({ type: String, minLength: 1, maxLength: 60, example: 'Groceries' })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name!: string;
}

/** `POST /public/v1/shopping-lists/items`. */
export class PublicShoppingItemsAddDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', example: EX_SHOPPING_LIST_ID })
  @IsOptional()
  @IsUUID('all')
  list_id?: string;

  @ApiProperty({ type: () => [PublicShoppingItemInput], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PublicShoppingItemInput)
  items!: PublicShoppingItemInput[];
}

/** `PATCH /public/v1/shopping-list-items/{id}`: at least one field (checked in the controller). */
export class PublicShoppingItemUpdateDto {
  @ApiPropertyOptional({ type: Boolean, example: true })
  @IsOptional()
  @IsBoolean()
  checked?: boolean;

  @ApiPropertyOptional({ type: String, minLength: 1, maxLength: 120, example: 'Butter' })
  @IsOptional()
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label?: string;

  @ApiPropertyOptional({ type: Number, exclusiveMinimum: true, minimum: 0, maximum: 9999, example: 1 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.000001)
  @Max(9999)
  quantity?: number;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 0, maximum: 9_999_999, example: 7.99 })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(9_999_999)
  unit_price?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 500, example: null })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uri', nullable: true, maxLength: 2048, example: 'https://shop.example/butter' })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  link?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uri', nullable: true, maxLength: 2048, example: 'https://shop.example/butter.jpg' })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  photo_url?: string | null;
}

// ── receipt lines ───────────────────────────────────────────────────────────

export class PublicReceiptItem {
  @ApiProperty({ type: String, format: 'uuid', example: EX.itemId })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid', example: EX.expenseId })
  expense_id!: string;
  @ApiProperty({ ...DATE, example: '2026-10-31' })
  date!: string;
  @ApiProperty({ type: String, nullable: true, example: 'Corner Shop' })
  merchant!: string | null;
  @ApiProperty({ type: String, example: 'BUTTER 82% 200G' })
  description!: string;
  @ApiProperty({ type: String, nullable: true, example: 'butter 82%' })
  product!: string | null;
  @ApiProperty({ ...DECIMAL, example: '2.000' })
  quantity!: string;
  @ApiProperty({ ...DECIMAL, example: '7.99' })
  unit_price!: string;
  @ApiProperty({ ...DECIMAL, example: '15.98' })
  total_price!: string;
  @ApiProperty({ ...DECIMAL, example: '2.00' })
  line_discount!: string;
  @ApiProperty({ ...DECIMAL, example: '13.98' })
  paid!: string;
  @ApiProperty({ type: String, example: 'PLN' })
  currency!: string;
}

export class PublicReceiptItemTotal {
  @ApiProperty({ type: String, example: 'PLN' })
  currency!: string;
  @ApiProperty({ ...DECIMAL, example: '213.40' })
  paid!: string;
  @ApiProperty({ ...DECIMAL, example: '27.000' })
  quantity!: string;
  @ApiProperty({ type: 'integer', example: 24 })
  lines!: number;
}

export class PublicReceiptItemSearch {
  @ApiProperty({ type: () => [PublicReceiptItem] })
  data!: PublicReceiptItem[];
  @ApiProperty({ type: String, nullable: true, example: null })
  next_cursor!: string | null;
  @ApiProperty({ type: Boolean, example: false })
  has_more!: boolean;
  @ApiProperty({ type: () => [PublicReceiptItemTotal] })
  totals!: PublicReceiptItemTotal[];
  @ApiProperty({ type: Boolean, example: false })
  totals_truncated!: boolean;
}

// ── products and prices ─────────────────────────────────────────────────────

export class PublicProduct {
  @ApiProperty({ type: String, example: 'butter 82%' })
  product!: string;
  @ApiProperty({ type: 'integer', example: 24 })
  purchase_count!: number;
  @ApiProperty({ ...DATE, example: '2026-12-18' })
  last_bought!: string;
}

export class PublicProductList {
  @ApiProperty({ type: () => [PublicProduct] })
  data!: PublicProduct[];
  @ApiProperty({ type: 'integer', example: 1 })
  total!: number;
}

export class PublicProductStore {
  @ApiProperty({ type: String, example: 'Corner Shop' })
  merchant!: string;
  @ApiProperty({ ...DECIMAL, example: '7.49' })
  latest_price!: string;
  @ApiProperty({ ...DATE, example: '2026-12-18' })
  latest_date!: string;
}

export class PublicProductPricePoint {
  @ApiProperty({ ...DATE, example: '2026-12-18' })
  date!: string;
  @ApiProperty({ type: String, example: 'Corner Shop' })
  merchant!: string;
  @ApiProperty({ ...DECIMAL, example: '7.99' })
  unit_price!: string;
  @ApiProperty({ ...DECIMAL, nullable: true, example: '6.99' })
  paid_unit_price!: string | null;
}

export class PublicProductPriceHistory {
  @ApiProperty({ type: String, example: 'butter 82%' })
  product!: string;
  @ApiProperty({ type: String, example: 'PLN' })
  currency!: string;
  @ApiProperty({ type: 'integer', example: 24 })
  purchase_count!: number;
  @ApiProperty({ type: () => [PublicProductStore] })
  stores!: PublicProductStore[];
  @ApiProperty({ type: () => [PublicProductPricePoint] })
  price_points!: PublicProductPricePoint[];
  @ApiProperty({ type: Boolean, example: false })
  price_points_truncated!: boolean;
}

// ── tags and projects ───────────────────────────────────────────────────────

export class PublicTag {
  @ApiProperty({ type: String, format: 'uuid', example: EX.tagId })
  id!: string;
  @ApiProperty({ type: String, nullable: true, example: 'work' })
  name!: string | null;
  @ApiProperty({ type: String, nullable: true, example: '#3b82f6' })
  color!: string | null;
  @ApiProperty({ type: String, nullable: true, example: null })
  icon!: string | null;
  @ApiProperty({ type: 'integer', example: 12 })
  usage_count!: number;
}

export class PublicTagList {
  @ApiProperty({ type: () => [PublicTag] })
  data!: PublicTag[];
  @ApiProperty({ type: [String], example: [] })
  encrypted_fields!: readonly string[];
}

export class PublicProject {
  @ApiProperty({ type: String, format: 'uuid', example: EX.projectId })
  id!: string;
  @ApiProperty({ type: String, nullable: true, example: 'Kitchen renovation' })
  name!: string | null;
  @ApiProperty({ type: String, nullable: true, example: null })
  color!: string | null;
  @ApiProperty({ type: String, nullable: true, example: null })
  icon!: string | null;
  @ApiProperty({ ...DATE, nullable: true, example: '2026-09-01' })
  start_date!: string | null;
  @ApiProperty({ ...DATE, nullable: true, example: null })
  end_date!: string | null;
  @ApiProperty({ ...DECIMAL, nullable: true, example: '20000.00' })
  budget!: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'PLN' })
  currency!: string | null;
  @ApiProperty({ type: Boolean, example: false })
  archived!: boolean;
}

export class PublicProjectList {
  @ApiProperty({ type: () => [PublicProject] })
  data!: PublicProject[];
  @ApiProperty({ type: [String], example: [] })
  encrypted_fields!: readonly string[];
}

// ── debts ───────────────────────────────────────────────────────────────────

export class PublicDebtRepayment {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ ...DECIMAL, example: '100.00' })
  amount!: string;
  @ApiProperty({ ...DATE, example: '2026-11-15' })
  date!: string;
  @ApiProperty({ type: String, nullable: true, example: null })
  description!: string | null;
}

export class PublicDebt {
  @ApiProperty({ type: String, format: 'uuid', example: EX_DEBT_ID })
  id!: string;
  @ApiProperty({ type: String, enum: ['lent', 'borrowed'], example: 'lent' })
  direction!: 'lent' | 'borrowed';
  @ApiProperty({ type: String, nullable: true, example: 'Anna' })
  contact_name!: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'Concert tickets' })
  description!: string | null;
  @ApiProperty({ ...DECIMAL, example: '300.00' })
  amount!: string;
  @ApiProperty({ ...DECIMAL, example: '100.00' })
  repaid!: string;
  @ApiProperty({ ...DECIMAL, example: '200.00' })
  remaining!: string;
  @ApiProperty({ type: String, example: 'PLN' })
  currency!: string;
  @ApiProperty({ type: String, enum: ['active', 'paid', 'overdue'], example: 'active' })
  status!: 'active' | 'paid' | 'overdue';
  @ApiProperty({ ...DATE, example: '2026-11-01' })
  date!: string;
  @ApiProperty({ ...DATE, nullable: true, example: null })
  due_date!: string | null;
  @ApiProperty({ type: () => [PublicDebtRepayment] })
  repayments!: PublicDebtRepayment[];
}

export class PublicDebtTotal {
  @ApiProperty({ type: String, example: 'PLN' })
  currency!: string;
  @ApiProperty({ ...DECIMAL, example: '200.00' })
  lent_remaining!: string;
  @ApiProperty({ ...DECIMAL, example: '0.00' })
  borrowed_remaining!: string;
}

export class PublicDebtSummary {
  @ApiProperty({ type: () => [PublicDebt] })
  data!: PublicDebt[];
  @ApiProperty({ type: () => [PublicDebtTotal] })
  totals!: PublicDebtTotal[];
  @ApiProperty({ type: [String], example: [] })
  encrypted_fields!: readonly string[];
  @ApiProperty({ type: 'integer', example: 1 })
  total!: number;
}

// ── shopping lists ──────────────────────────────────────────────────────────

export class PublicShoppingListSummary {
  @ApiProperty({ type: String, format: 'uuid', example: EX_SHOPPING_LIST_ID })
  id!: string;
  @ApiProperty({ type: String, example: 'Groceries' })
  name!: string;
  @ApiProperty({ type: Boolean, example: true })
  is_default!: boolean;
  @ApiProperty({ type: Boolean, example: false })
  archived!: boolean;
  @ApiProperty({ ...DECIMAL, nullable: true, example: null })
  budget_cap!: string | null;
  @ApiProperty({ type: 'integer', example: 5 })
  items_total!: number;
  @ApiProperty({ type: 'integer', example: 2 })
  items_checked!: number;
}

export class PublicShoppingListSummaryList {
  @ApiProperty({ type: () => [PublicShoppingListSummary] })
  data!: PublicShoppingListSummary[];
}

export class PublicShoppingListItem {
  @ApiProperty({ type: String, format: 'uuid', example: EX_SHOPPING_ITEM_ID })
  id!: string;
  @ApiProperty({ type: String, example: 'Butter' })
  label!: string;
  @ApiProperty({ type: String, nullable: true, example: null })
  product!: string | null;
  @ApiProperty({ ...DECIMAL, example: '2.000' })
  quantity!: string;
  @ApiProperty({ ...DECIMAL, nullable: true, example: '7.99' })
  unit_price!: string | null;
  @ApiProperty({ type: String, nullable: true, example: null })
  note!: string | null;
  @ApiProperty({ type: String, format: 'uri', nullable: true, example: 'https://shop.example/butter' })
  link!: string | null;
  @ApiProperty({ type: Boolean, example: false })
  has_photo!: boolean;
  @ApiProperty({ type: Boolean, example: false })
  checked!: boolean;
}

export class PublicShoppingList {
  @ApiProperty({ type: String, format: 'uuid', example: EX_SHOPPING_LIST_ID })
  id!: string;
  @ApiProperty({ type: String, example: 'Groceries' })
  name!: string;
  @ApiProperty({ type: Boolean, example: true })
  is_default!: boolean;
  @ApiProperty({ type: Boolean, example: false })
  archived!: boolean;
  @ApiProperty({ ...DECIMAL, nullable: true, example: null })
  budget_cap!: string | null;
  @ApiProperty({ type: () => [PublicShoppingListItem] })
  items!: PublicShoppingListItem[];
  @ApiProperty({ type: 'integer', example: 5 })
  items_total!: number;
  @ApiProperty({ type: Boolean, example: false })
  items_truncated!: boolean;
}

/** The changed item, as `PATCH /public/v1/shopping-list-items/{id}` answers it. */
export class PublicShoppingItemUpdated {
  @ApiProperty({ type: String, format: 'uuid', example: EX_SHOPPING_ITEM_ID })
  id!: string;
  @ApiProperty({ type: String, example: 'Butter' })
  label!: string;
  @ApiProperty({ ...DECIMAL, example: '1.000' })
  quantity!: string;
  @ApiProperty({ ...DECIMAL, nullable: true, example: '7.99' })
  unit_price!: string | null;
  @ApiProperty({ type: String, nullable: true, example: null })
  note!: string | null;
  @ApiProperty({ type: String, format: 'uri', nullable: true, example: 'https://shop.example/butter' })
  link!: string | null;
  @ApiProperty({ type: Boolean, example: false })
  has_photo!: boolean;
  @ApiProperty({ type: Boolean, example: true })
  checked!: boolean;
}

// ── savings goals ───────────────────────────────────────────────────────────

export class PublicSavingsGoal {
  @ApiProperty({ type: String, format: 'uuid', example: EX_GOAL_ID })
  id!: string;
  @ApiProperty({ type: String, example: 'Holiday' })
  name!: string;
  @ApiProperty({ ...DECIMAL, example: '5000.00' })
  target!: string;
  @ApiProperty({ ...DECIMAL, example: '1250.00' })
  saved!: string;
  @ApiProperty({ ...DECIMAL, example: '3750.00' })
  remaining!: string;
  @ApiProperty({ type: Number, example: 25 })
  progress_pct!: number;
  @ApiProperty({ type: String, example: 'PLN' })
  currency!: string;
  @ApiProperty({ ...DATE, example: '2027-06-30' })
  deadline!: string;
  @ApiProperty({ type: String, example: 'active' })
  status!: string;
}

export class PublicSavingsGoalList {
  @ApiProperty({ type: () => [PublicSavingsGoal] })
  data!: PublicSavingsGoal[];
}
