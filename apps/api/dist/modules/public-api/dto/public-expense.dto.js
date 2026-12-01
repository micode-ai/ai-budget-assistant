"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicConnectedAccountList = exports.PublicConnectedAccount = exports.PublicAccount = exports.PublicAccountUser = exports.PublicCategoryList = exports.PublicCategory = exports.PublicExpenseChanges = exports.PublicExpenseDeleteChange = exports.PublicExpenseUpsertChange = exports.PublicExpenseList = exports.PublicExpense = exports.PublicCreatedByUser = exports.PublicCreatedByApp = exports.PublicExpenseItem = exports.PublicCategorySplit = exports.PublicRef = exports.PublicLocation = exports.PublicExpenseUpdateDto = exports.PublicExpenseCreateDto = exports.PublicExpenseItemInput = exports.PublicLocationInput = exports.NotNullIfPresent = exports.IsPositiveDecimalConstraint = exports.RawValue = exports.PUBLIC_ITEMS_MAX = exports.PUBLIC_TAGS_MAX = exports.PUBLIC_LOCATION_NAME_MAX = exports.PUBLIC_MERCHANT_MAX = exports.PUBLIC_NOTES_MAX = exports.PUBLIC_DESCRIPTION_MAX = exports.CURRENCY = exports.MONEY = exports.ListPublicExpenseChangesQueryDto = exports.PUBLIC_CHANGES_MAX_LIMIT = exports.PUBLIC_CHANGES_DEFAULT_LIMIT = exports.ListPublicExpensesQueryDto = exports.ListPublicCategoriesQueryDto = exports.PUBLIC_EXPENSES_MAX_LIMIT = exports.PUBLIC_EXPENSES_DEFAULT_LIMIT = exports.IsDateOnlyConstraint = exports.EX = void 0;
exports.isDateOnly = isDateOnly;
const swagger_1 = require("@nestjs/swagger");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
exports.EX = {
    expenseId: '3f2b8c1e-7d4a-4f6b-9c2e-1a5d8e9f0b37',
    categoryId: '8a6e0f52-1c3b-4d7e-a9f8-2b4c6d8e0f13',
    tagId: 'c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f',
    projectId: '5e4d3c2b-1a09-4f8e-b7d6-c5b4a3928170',
    itemId: '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
    userId: '2d4f6a8c-0e1b-4c3d-9e5f-7a9b1c3d5e7f',
    accountId: '7c9e1a3b-5d7f-4b2c-8e4a-6f8b0d2c4e6a',
    clientId: 'aba_ci_q7Lx2Vb9TmR4kWc8Zp1sYg',
    cursor: 'eyJ1IjoiMjAyNi0xMC0zMVQxMjozNDo1Ni43ODlaIiwiaSI6IjNmMmI4YzFlIn0',
};
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
function isDateOnly(value) {
    if (typeof value !== 'string')
        return false;
    const m = DATE_ONLY.exec(value);
    if (!m)
        return false;
    const d = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
let IsDateOnlyConstraint = class IsDateOnlyConstraint {
    validate(value) {
        return isDateOnly(value);
    }
    defaultMessage(args) {
        return `${args?.property ?? 'value'} must be a date in YYYY-MM-DD format`;
    }
};
exports.IsDateOnlyConstraint = IsDateOnlyConstraint;
exports.IsDateOnlyConstraint = IsDateOnlyConstraint = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'isDateOnly', async: false })
], IsDateOnlyConstraint);
exports.PUBLIC_EXPENSES_DEFAULT_LIMIT = 50;
exports.PUBLIC_EXPENSES_MAX_LIMIT = 200;
class ListPublicCategoriesQueryDto {
}
exports.ListPublicCategoriesQueryDto = ListPublicCategoriesQueryDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['expense', 'income'], default: 'expense', example: 'income' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['expense', 'income']),
    __metadata("design:type", String)
], ListPublicCategoriesQueryDto.prototype, "type", void 0);
class ListPublicExpensesQueryDto {
}
exports.ListPublicExpensesQueryDto = ListPublicExpensesQueryDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-10-01' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Validate)(IsDateOnlyConstraint),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "date_from", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-10-31' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Validate)(IsDateOnlyConstraint),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "date_to", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: exports.EX.categoryId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, minLength: 1, maxLength: 200, example: 'Biedronka' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "merchant", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: exports.EX.projectId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "project_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, minLength: 1, maxLength: 200, example: 'coffee' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "search", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: 'integer',
        minimum: 1,
        maximum: exports.PUBLIC_EXPENSES_MAX_LIMIT,
        default: exports.PUBLIC_EXPENSES_DEFAULT_LIMIT,
        example: 50,
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(exports.PUBLIC_EXPENSES_MAX_LIMIT),
    __metadata("design:type", Number)
], ListPublicExpensesQueryDto.prototype, "limit", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: 1024, example: exports.EX.cursor }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1024),
    __metadata("design:type", String)
], ListPublicExpensesQueryDto.prototype, "cursor", void 0);
exports.PUBLIC_CHANGES_DEFAULT_LIMIT = 200;
exports.PUBLIC_CHANGES_MAX_LIMIT = 200;
class ListPublicExpenseChangesQueryDto {
}
exports.ListPublicExpenseChangesQueryDto = ListPublicExpenseChangesQueryDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: 'integer',
        minimum: 1,
        maximum: exports.PUBLIC_CHANGES_MAX_LIMIT,
        default: exports.PUBLIC_CHANGES_DEFAULT_LIMIT,
        example: 200,
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(exports.PUBLIC_CHANGES_MAX_LIMIT),
    __metadata("design:type", Number)
], ListPublicExpenseChangesQueryDto.prototype, "limit", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: 1024, example: exports.EX.cursor }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1024),
    __metadata("design:type", String)
], ListPublicExpenseChangesQueryDto.prototype, "cursor", void 0);
exports.MONEY = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;
const QUANTITY = /^(0|[1-9]\d{0,6})(\.\d{1,3})?$/;
exports.CURRENCY = /^[A-Z]{3}$/;
const TIME_HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
exports.PUBLIC_DESCRIPTION_MAX = 500;
exports.PUBLIC_NOTES_MAX = 2000;
exports.PUBLIC_MERCHANT_MAX = 120;
exports.PUBLIC_LOCATION_NAME_MAX = 200;
exports.PUBLIC_TAGS_MAX = 50;
exports.PUBLIC_ITEMS_MAX = 500;
const RawValue = () => (0, class_transformer_1.Transform)(({ obj, key }) => obj[key]);
exports.RawValue = RawValue;
let IsPositiveDecimalConstraint = class IsPositiveDecimalConstraint {
    validate(value) {
        return typeof value === 'string' && Number(value) > 0;
    }
    defaultMessage(args) {
        return `${args?.property ?? 'value'} must be greater than 0`;
    }
};
exports.IsPositiveDecimalConstraint = IsPositiveDecimalConstraint;
exports.IsPositiveDecimalConstraint = IsPositiveDecimalConstraint = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'isPositiveDecimal', async: false })
], IsPositiveDecimalConstraint);
const NotNullIfPresent = () => (0, class_validator_1.ValidateIf)((_o, v) => v !== undefined);
exports.NotNullIfPresent = NotNullIfPresent;
class PublicLocationInput {
}
exports.PublicLocationInput = PublicLocationInput;
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, minimum: -90, maximum: 90, example: 52.2297 }),
    (0, class_validator_1.IsNumber)({ allowNaN: false, allowInfinity: false }),
    (0, class_validator_1.Min)(-90),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], PublicLocationInput.prototype, "lat", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, minimum: -180, maximum: 180, example: 21.0122 }),
    (0, class_validator_1.IsNumber)({ allowNaN: false, allowInfinity: false }),
    (0, class_validator_1.Min)(-180),
    (0, class_validator_1.Max)(180),
    __metadata("design:type", Number)
], PublicLocationInput.prototype, "lng", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, maxLength: exports.PUBLIC_LOCATION_NAME_MAX, example: 'Marszałkowska 10, Warszawa' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_LOCATION_NAME_MAX),
    __metadata("design:type", Object)
], PublicLocationInput.prototype, "name", void 0);
class PublicExpenseItemInput {
}
exports.PublicExpenseItemInput = PublicExpenseItemInput;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, minLength: 1, maxLength: exports.PUBLIC_DESCRIPTION_MAX, example: 'Milk 2% 1 l' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_DESCRIPTION_MAX),
    __metadata("design:type", String)
], PublicExpenseItemInput.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: QUANTITY.source, default: '1', example: '2' }),
    (0, class_validator_1.IsOptional)(),
    (0, exports.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(QUANTITY, { message: 'quantity must be a decimal string with at most 3 decimal places' }),
    (0, class_validator_1.Validate)(IsPositiveDecimalConstraint),
    __metadata("design:type", String)
], PublicExpenseItemInput.prototype, "quantity", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: exports.MONEY.source, default: '0', example: '3.49' }),
    (0, class_validator_1.IsOptional)(),
    (0, exports.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(exports.MONEY, { message: 'unit_price must be a decimal string with at most 2 decimal places' }),
    __metadata("design:type", String)
], PublicExpenseItemInput.prototype, "unit_price", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, pattern: exports.MONEY.source, example: '6.98' }),
    (0, exports.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(exports.MONEY, { message: 'total_price must be a decimal string with at most 2 decimal places' }),
    __metadata("design:type", String)
], PublicExpenseItemInput.prototype, "total_price", void 0);
class PublicExpenseCreateDto {
}
exports.PublicExpenseCreateDto = PublicExpenseCreateDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, pattern: exports.MONEY.source, example: '42.50' }),
    (0, exports.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(exports.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    (0, class_validator_1.Validate)(IsPositiveDecimalConstraint),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: exports.CURRENCY.source, example: 'PLN' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(exports.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-31' }),
    (0, class_validator_1.Validate)(IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: TIME_HH_MM.source, example: '18:45' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(TIME_HH_MM, { message: 'time must be HH:mm' }),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "time", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: exports.EX.categoryId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: exports.PUBLIC_DESCRIPTION_MAX, example: 'Weekly groceries' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_DESCRIPTION_MAX),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: exports.PUBLIC_MERCHANT_MAX, example: 'Biedronka' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_MERCHANT_MAX),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "merchant", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: exports.PUBLIC_NOTES_MAX, example: 'Paid with the family card' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_NOTES_MAX),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: () => PublicLocationInput }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => PublicLocationInput),
    __metadata("design:type", PublicLocationInput)
], PublicExpenseCreateDto.prototype, "location", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [String], format: 'uuid', maxItems: exports.PUBLIC_TAGS_MAX, uniqueItems: true, example: [exports.EX.tagId] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(exports.PUBLIC_TAGS_MAX),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], PublicExpenseCreateDto.prototype, "tag_ids", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: exports.EX.projectId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], PublicExpenseCreateDto.prototype, "project_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: () => [PublicExpenseItemInput], minItems: 1, maxItems: exports.PUBLIC_ITEMS_MAX }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(exports.PUBLIC_ITEMS_MAX),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PublicExpenseItemInput),
    __metadata("design:type", Array)
], PublicExpenseCreateDto.prototype, "items", void 0);
class PublicExpenseUpdateDto {
}
exports.PublicExpenseUpdateDto = PublicExpenseUpdateDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: exports.MONEY.source, example: '45.00' }),
    (0, exports.NotNullIfPresent)(),
    (0, exports.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(exports.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    (0, class_validator_1.Validate)(IsPositiveDecimalConstraint),
    __metadata("design:type", String)
], PublicExpenseUpdateDto.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: exports.CURRENCY.source, example: 'EUR' }),
    (0, exports.NotNullIfPresent)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(exports.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicExpenseUpdateDto.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-10-30' }),
    (0, exports.NotNullIfPresent)(),
    (0, class_validator_1.Validate)(IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicExpenseUpdateDto.prototype, "date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, pattern: TIME_HH_MM.source, example: '09:15' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(TIME_HH_MM, { message: 'time must be HH:mm' }),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "time", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, format: 'uuid', example: exports.EX.categoryId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, maxLength: exports.PUBLIC_DESCRIPTION_MAX, example: 'Groceries and household' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_DESCRIPTION_MAX),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, maxLength: exports.PUBLIC_MERCHANT_MAX, example: 'Lidl' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_MERCHANT_MAX),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "merchant", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, maxLength: exports.PUBLIC_NOTES_MAX, example: null }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_NOTES_MAX),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: () => PublicLocationInput, nullable: true }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => PublicLocationInput),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "location", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [String], format: 'uuid', maxItems: exports.PUBLIC_TAGS_MAX, uniqueItems: true, example: [] }),
    (0, exports.NotNullIfPresent)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(exports.PUBLIC_TAGS_MAX),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], PublicExpenseUpdateDto.prototype, "tag_ids", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, format: 'uuid', example: null }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", Object)
], PublicExpenseUpdateDto.prototype, "project_id", void 0);
const ISO_TS = { type: String, format: 'date-time' };
const DECIMAL = { type: String, pattern: '^\\d+(\\.\\d+)?$' };
class PublicLocation {
}
exports.PublicLocation = PublicLocation;
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, example: 52.2297 }),
    __metadata("design:type", Number)
], PublicLocation.prototype, "lat", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, example: 21.0122 }),
    __metadata("design:type", Number)
], PublicLocation.prototype, "lng", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Marszałkowska 10, Warszawa' }),
    __metadata("design:type", Object)
], PublicLocation.prototype, "name", void 0);
class PublicRef {
}
exports.PublicRef = PublicRef;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.tagId }),
    __metadata("design:type", String)
], PublicRef.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'household' }),
    __metadata("design:type", Object)
], PublicRef.prototype, "name", void 0);
class PublicCategorySplit {
}
exports.PublicCategorySplit = PublicCategorySplit;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.categoryId }),
    __metadata("design:type", String)
], PublicCategorySplit.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '30.00' }),
    __metadata("design:type", String)
], PublicCategorySplit.prototype, "amount", void 0);
class PublicExpenseItem {
}
exports.PublicExpenseItem = PublicExpenseItem;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.itemId }),
    __metadata("design:type", String)
], PublicExpenseItem.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Milk 2% 1 l' }),
    __metadata("design:type", Object)
], PublicExpenseItem.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '2.000' }),
    __metadata("design:type", String)
], PublicExpenseItem.prototype, "quantity", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '3.49' }),
    __metadata("design:type", String)
], PublicExpenseItem.prototype, "unit_price", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '6.98' }),
    __metadata("design:type", String)
], PublicExpenseItem.prototype, "total_price", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '0.00' }),
    __metadata("design:type", String)
], PublicExpenseItem.prototype, "line_discount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', nullable: true, example: exports.EX.categoryId }),
    __metadata("design:type", Object)
], PublicExpenseItem.prototype, "category_id", void 0);
class PublicCreatedByApp {
}
exports.PublicCreatedByApp = PublicCreatedByApp;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: exports.EX.clientId }),
    __metadata("design:type", String)
], PublicCreatedByApp.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'AI Accounting' }),
    __metadata("design:type", String)
], PublicCreatedByApp.prototype, "name", void 0);
class PublicCreatedByUser {
}
exports.PublicCreatedByUser = PublicCreatedByUser;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.userId }),
    __metadata("design:type", String)
], PublicCreatedByUser.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'Anna' }),
    __metadata("design:type", String)
], PublicCreatedByUser.prototype, "name", void 0);
class PublicExpense {
}
exports.PublicExpense = PublicExpense;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.expenseId }),
    __metadata("design:type", String)
], PublicExpense.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '42.50' }),
    __metadata("design:type", String)
], PublicExpense.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'PLN' }),
    __metadata("design:type", String)
], PublicExpense.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-31' }),
    __metadata("design:type", String)
], PublicExpense.prototype, "date", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: '18:45' }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "time", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', nullable: true, example: exports.EX.categoryId }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Weekly groceries' }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Biedronka' }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "merchant", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicLocation, nullable: true }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "location", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicRef] }),
    __metadata("design:type", Array)
], PublicExpense.prototype, "tags", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicRef, nullable: true }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "project", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicCategorySplit] }),
    __metadata("design:type", Array)
], PublicExpense.prototype, "category_splits", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: () => [PublicExpenseItem] }),
    __metadata("design:type", Array)
], PublicExpense.prototype, "items", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "discount_amount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "deposit_amount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicExpense.prototype, "is_debt", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicExpense.prototype, "is_debt_repayment", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicExpense.prototype, "is_split_receivable", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicExpense.prototype, "is_recurring", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'api' }),
    __metadata("design:type", String)
], PublicExpense.prototype, "source", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicCreatedByApp, nullable: true }),
    __metadata("design:type", Object)
], PublicExpense.prototype, "created_by_app", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicCreatedByUser }),
    __metadata("design:type", PublicCreatedByUser)
], PublicExpense.prototype, "created_by_user", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicExpense.prototype, "has_receipt", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String], example: [] }),
    __metadata("design:type", Array)
], PublicExpense.prototype, "encrypted_fields", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-10-31T17:46:02.114Z' }),
    __metadata("design:type", String)
], PublicExpense.prototype, "created_at", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-10-31T17:46:02.114Z' }),
    __metadata("design:type", String)
], PublicExpense.prototype, "updated_at", void 0);
class PublicExpenseList {
}
exports.PublicExpenseList = PublicExpenseList;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicExpense] }),
    __metadata("design:type", Array)
], PublicExpenseList.prototype, "data", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: exports.EX.cursor }),
    __metadata("design:type", Object)
], PublicExpenseList.prototype, "next_cursor", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: true }),
    __metadata("design:type", Boolean)
], PublicExpenseList.prototype, "has_more", void 0);
class PublicExpenseUpsertChange {
}
exports.PublicExpenseUpsertChange = PublicExpenseUpsertChange;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['upsert'], example: 'upsert' }),
    __metadata("design:type", String)
], PublicExpenseUpsertChange.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicExpense }),
    __metadata("design:type", PublicExpense)
], PublicExpenseUpsertChange.prototype, "expense", void 0);
class PublicExpenseDeleteChange {
}
exports.PublicExpenseDeleteChange = PublicExpenseDeleteChange;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['delete'], example: 'delete' }),
    __metadata("design:type", String)
], PublicExpenseDeleteChange.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.expenseId }),
    __metadata("design:type", String)
], PublicExpenseDeleteChange.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-10-31T18:02:40.517Z' }),
    __metadata("design:type", String)
], PublicExpenseDeleteChange.prototype, "deleted_at", void 0);
let PublicExpenseChanges = class PublicExpenseChanges {
};
exports.PublicExpenseChanges = PublicExpenseChanges;
__decorate([
    (0, swagger_1.ApiProperty)({
        type: 'array',
        items: {
            oneOf: [{ $ref: (0, swagger_1.getSchemaPath)(PublicExpenseUpsertChange) }, { $ref: (0, swagger_1.getSchemaPath)(PublicExpenseDeleteChange) }],
            discriminator: {
                propertyName: 'type',
                mapping: {
                    upsert: (0, swagger_1.getSchemaPath)(PublicExpenseUpsertChange),
                    delete: (0, swagger_1.getSchemaPath)(PublicExpenseDeleteChange),
                },
            },
        },
    }),
    __metadata("design:type", Array)
], PublicExpenseChanges.prototype, "changes", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: exports.EX.cursor }),
    __metadata("design:type", String)
], PublicExpenseChanges.prototype, "next_cursor", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicExpenseChanges.prototype, "has_more", void 0);
exports.PublicExpenseChanges = PublicExpenseChanges = __decorate([
    (0, swagger_1.ApiExtraModels)(PublicExpenseUpsertChange, PublicExpenseDeleteChange)
], PublicExpenseChanges);
class PublicCategory {
}
exports.PublicCategory = PublicCategory;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.categoryId }),
    __metadata("design:type", String)
], PublicCategory.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Groceries' }),
    __metadata("design:type", Object)
], PublicCategory.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicCategory.prototype, "parent_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'cart' }),
    __metadata("design:type", Object)
], PublicCategory.prototype, "icon", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: '#4CAF50' }),
    __metadata("design:type", Object)
], PublicCategory.prototype, "color", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'expense' }),
    __metadata("design:type", String)
], PublicCategory.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String], example: [] }),
    __metadata("design:type", Array)
], PublicCategory.prototype, "encrypted_fields", void 0);
class PublicCategoryList {
}
exports.PublicCategoryList = PublicCategoryList;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicCategory] }),
    __metadata("design:type", Array)
], PublicCategoryList.prototype, "data", void 0);
class PublicAccountUser {
}
exports.PublicAccountUser = PublicAccountUser;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.userId }),
    __metadata("design:type", String)
], PublicAccountUser.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'Anna' }),
    __metadata("design:type", String)
], PublicAccountUser.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'PLN' }),
    __metadata("design:type", String)
], PublicAccountUser.prototype, "base_currency", void 0);
class PublicAccount {
}
exports.PublicAccount = PublicAccount;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.accountId }),
    __metadata("design:type", String)
], PublicAccount.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'Family budget' }),
    __metadata("design:type", String)
], PublicAccount.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['personal', 'business', 'shared', 'investment', 'trip'], example: 'shared' }),
    __metadata("design:type", String)
], PublicAccount.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'PLN' }),
    __metadata("design:type", String)
], PublicAccount.prototype, "base_currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['owner', 'editor'], example: 'owner' }),
    __metadata("design:type", String)
], PublicAccount.prototype, "role", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['none', 'text'], example: 'none' }),
    __metadata("design:type", String)
], PublicAccount.prototype, "encryption", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicAccount.prototype, "read_only", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicAccountUser }),
    __metadata("design:type", PublicAccountUser)
], PublicAccount.prototype, "user", void 0);
class PublicConnectedAccount {
}
exports.PublicConnectedAccount = PublicConnectedAccount;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX.accountId }),
    __metadata("design:type", String)
], PublicConnectedAccount.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Family budget' }),
    __metadata("design:type", Object)
], PublicConnectedAccount.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, enum: ['personal', 'business', 'shared', 'trip', 'investment'], example: 'shared' }),
    __metadata("design:type", Object)
], PublicConnectedAccount.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'PLN' }),
    __metadata("design:type", Object)
], PublicConnectedAccount.prototype, "base_currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['read', 'read_write'], example: 'read_write' }),
    __metadata("design:type", String)
], PublicConnectedAccount.prototype, "access", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: true }),
    __metadata("design:type", Boolean)
], PublicConnectedAccount.prototype, "active", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['role', 'encrypted', 'archived'], nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicConnectedAccount.prototype, "reason", void 0);
class PublicConnectedAccountList {
}
exports.PublicConnectedAccountList = PublicConnectedAccountList;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicConnectedAccount] }),
    __metadata("design:type", Array)
], PublicConnectedAccountList.prototype, "data", void 0);
//# sourceMappingURL=public-expense.dto.js.map