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
exports.PublicIncomeChanges = exports.PublicIncomeDeleteChange = exports.PublicIncomeUpsertChange = exports.PublicIncomeList = exports.PublicIncome = exports.PublicIncomeUpdateDto = exports.PublicIncomeCreateDto = exports.ListPublicIncomeChangesQueryDto = exports.ListPublicIncomesQueryDto = exports.IsNotBeforeFromConstraint = exports.EX_INCOME_ID = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const public_expense_dto_1 = require("./public-expense.dto");
exports.EX_INCOME_ID = '6b1f4a7c-2e9d-4c3a-8f5b-0d7e9a1c3b25';
const ISO_TS = { type: String, format: 'date-time' };
const DECIMAL = { type: String, pattern: '^\\d+(\\.\\d+)?$' };
let IsNotBeforeFromConstraint = class IsNotBeforeFromConstraint {
    validate(value, args) {
        const from = args?.object?.date_from;
        if (typeof value !== 'string' || typeof from !== 'string')
            return true;
        return value >= from;
    }
    defaultMessage() {
        return 'date_to must not be earlier than date_from';
    }
};
exports.IsNotBeforeFromConstraint = IsNotBeforeFromConstraint;
exports.IsNotBeforeFromConstraint = IsNotBeforeFromConstraint = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'isNotBeforeFrom', async: false })
], IsNotBeforeFromConstraint);
class ListPublicIncomesQueryDto {
}
exports.ListPublicIncomesQueryDto = ListPublicIncomesQueryDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-10-01' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], ListPublicIncomesQueryDto.prototype, "date_from", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-10-31' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    (0, class_validator_1.Validate)(IsNotBeforeFromConstraint),
    __metadata("design:type", String)
], ListPublicIncomesQueryDto.prototype, "date_to", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: public_expense_dto_1.EX.categoryId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], ListPublicIncomesQueryDto.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: public_expense_dto_1.EX.projectId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], ListPublicIncomesQueryDto.prototype, "project_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, minLength: 1, maxLength: 200, example: 'salary' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], ListPublicIncomesQueryDto.prototype, "search", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: 'integer',
        minimum: 1,
        maximum: public_expense_dto_1.PUBLIC_EXPENSES_MAX_LIMIT,
        default: public_expense_dto_1.PUBLIC_EXPENSES_DEFAULT_LIMIT,
        example: 50,
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(public_expense_dto_1.PUBLIC_EXPENSES_MAX_LIMIT),
    __metadata("design:type", Number)
], ListPublicIncomesQueryDto.prototype, "limit", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: 1024, example: public_expense_dto_1.EX.cursor }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1024),
    __metadata("design:type", String)
], ListPublicIncomesQueryDto.prototype, "cursor", void 0);
class ListPublicIncomeChangesQueryDto {
}
exports.ListPublicIncomeChangesQueryDto = ListPublicIncomeChangesQueryDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: 'integer',
        minimum: 1,
        maximum: public_expense_dto_1.PUBLIC_CHANGES_MAX_LIMIT,
        default: public_expense_dto_1.PUBLIC_CHANGES_DEFAULT_LIMIT,
        example: 200,
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(public_expense_dto_1.PUBLIC_CHANGES_MAX_LIMIT),
    __metadata("design:type", Number)
], ListPublicIncomeChangesQueryDto.prototype, "limit", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: 1024, example: public_expense_dto_1.EX.cursor }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1024),
    __metadata("design:type", String)
], ListPublicIncomeChangesQueryDto.prototype, "cursor", void 0);
class PublicIncomeCreateDto {
}
exports.PublicIncomeCreateDto = PublicIncomeCreateDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, pattern: public_expense_dto_1.MONEY.source, example: '4200.00' }),
    (0, public_expense_dto_1.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsPositiveDecimalConstraint),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.CURRENCY.source, example: 'PLN' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-31' }),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: public_expense_dto_1.EX.categoryId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: public_expense_dto_1.PUBLIC_DESCRIPTION_MAX, example: 'October salary' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(public_expense_dto_1.PUBLIC_DESCRIPTION_MAX),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, maxLength: public_expense_dto_1.PUBLIC_NOTES_MAX, example: 'Including the quarterly bonus' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(public_expense_dto_1.PUBLIC_NOTES_MAX),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [String], format: 'uuid', maxItems: public_expense_dto_1.PUBLIC_TAGS_MAX, uniqueItems: true, example: [public_expense_dto_1.EX.tagId] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(public_expense_dto_1.PUBLIC_TAGS_MAX),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], PublicIncomeCreateDto.prototype, "tag_ids", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: public_expense_dto_1.EX.projectId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], PublicIncomeCreateDto.prototype, "project_id", void 0);
class PublicIncomeUpdateDto {
}
exports.PublicIncomeUpdateDto = PublicIncomeUpdateDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.MONEY.source, example: '4300.00' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, public_expense_dto_1.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsPositiveDecimalConstraint),
    __metadata("design:type", String)
], PublicIncomeUpdateDto.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.CURRENCY.source, example: 'EUR' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicIncomeUpdateDto.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-10-30' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicIncomeUpdateDto.prototype, "date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, format: 'uuid', example: public_expense_dto_1.EX.categoryId }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", Object)
], PublicIncomeUpdateDto.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, maxLength: public_expense_dto_1.PUBLIC_DESCRIPTION_MAX, example: 'Salary' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(public_expense_dto_1.PUBLIC_DESCRIPTION_MAX),
    __metadata("design:type", Object)
], PublicIncomeUpdateDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, maxLength: public_expense_dto_1.PUBLIC_NOTES_MAX, example: null }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(public_expense_dto_1.PUBLIC_NOTES_MAX),
    __metadata("design:type", Object)
], PublicIncomeUpdateDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [String], format: 'uuid', maxItems: public_expense_dto_1.PUBLIC_TAGS_MAX, uniqueItems: true, example: [] }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(public_expense_dto_1.PUBLIC_TAGS_MAX),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], PublicIncomeUpdateDto.prototype, "tag_ids", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, nullable: true, format: 'uuid', example: null }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", Object)
], PublicIncomeUpdateDto.prototype, "project_id", void 0);
class PublicIncome {
}
exports.PublicIncome = PublicIncome;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX_INCOME_ID }),
    __metadata("design:type", String)
], PublicIncome.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '4200.00' }),
    __metadata("design:type", String)
], PublicIncome.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'PLN' }),
    __metadata("design:type", String)
], PublicIncome.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-31' }),
    __metadata("design:type", String)
], PublicIncome.prototype, "date", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'October salary' }),
    __metadata("design:type", Object)
], PublicIncome.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicIncome.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => public_expense_dto_1.PublicRef, nullable: true }),
    __metadata("design:type", Object)
], PublicIncome.prototype, "category", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [public_expense_dto_1.PublicRef] }),
    __metadata("design:type", Array)
], PublicIncome.prototype, "tags", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => public_expense_dto_1.PublicRef, nullable: true }),
    __metadata("design:type", Object)
], PublicIncome.prototype, "project", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'api' }),
    __metadata("design:type", String)
], PublicIncome.prototype, "source", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicIncome.prototype, "is_debt", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicIncome.prototype, "is_debt_repayment", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicIncome.prototype, "is_split_receivable", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicIncome.prototype, "is_transfer", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => public_expense_dto_1.PublicCreatedByApp, nullable: true }),
    __metadata("design:type", Object)
], PublicIncome.prototype, "created_by_app", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String], example: [] }),
    __metadata("design:type", Array)
], PublicIncome.prototype, "encrypted_fields", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-10-31T17:46:02.114Z' }),
    __metadata("design:type", String)
], PublicIncome.prototype, "created_at", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-10-31T17:46:02.114Z' }),
    __metadata("design:type", String)
], PublicIncome.prototype, "updated_at", void 0);
class PublicIncomeList {
}
exports.PublicIncomeList = PublicIncomeList;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicIncome] }),
    __metadata("design:type", Array)
], PublicIncomeList.prototype, "data", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: public_expense_dto_1.EX.cursor }),
    __metadata("design:type", Object)
], PublicIncomeList.prototype, "next_cursor", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: true }),
    __metadata("design:type", Boolean)
], PublicIncomeList.prototype, "has_more", void 0);
class PublicIncomeUpsertChange {
}
exports.PublicIncomeUpsertChange = PublicIncomeUpsertChange;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['upsert'], example: 'upsert' }),
    __metadata("design:type", String)
], PublicIncomeUpsertChange.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicIncome }),
    __metadata("design:type", PublicIncome)
], PublicIncomeUpsertChange.prototype, "income", void 0);
class PublicIncomeDeleteChange {
}
exports.PublicIncomeDeleteChange = PublicIncomeDeleteChange;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['delete'], example: 'delete' }),
    __metadata("design:type", String)
], PublicIncomeDeleteChange.prototype, "type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX_INCOME_ID }),
    __metadata("design:type", String)
], PublicIncomeDeleteChange.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-10-31T18:02:40.517Z' }),
    __metadata("design:type", String)
], PublicIncomeDeleteChange.prototype, "deleted_at", void 0);
let PublicIncomeChanges = class PublicIncomeChanges {
};
exports.PublicIncomeChanges = PublicIncomeChanges;
__decorate([
    (0, swagger_1.ApiProperty)({
        type: 'array',
        items: {
            oneOf: [
                { $ref: (0, swagger_1.getSchemaPath)(PublicIncomeUpsertChange) },
                { $ref: (0, swagger_1.getSchemaPath)(PublicIncomeDeleteChange) },
            ],
            discriminator: {
                propertyName: 'type',
                mapping: {
                    upsert: (0, swagger_1.getSchemaPath)(PublicIncomeUpsertChange),
                    delete: (0, swagger_1.getSchemaPath)(PublicIncomeDeleteChange),
                },
            },
        },
    }),
    __metadata("design:type", Array)
], PublicIncomeChanges.prototype, "changes", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: public_expense_dto_1.EX.cursor }),
    __metadata("design:type", String)
], PublicIncomeChanges.prototype, "next_cursor", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicIncomeChanges.prototype, "has_more", void 0);
exports.PublicIncomeChanges = PublicIncomeChanges = __decorate([
    (0, swagger_1.ApiExtraModels)(PublicIncomeUpsertChange, PublicIncomeDeleteChange)
], PublicIncomeChanges);
//# sourceMappingURL=public-income.dto.js.map