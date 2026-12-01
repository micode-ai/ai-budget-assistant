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
exports.PublicBudgetList = exports.PublicBudget = exports.PublicBudgetProgress = exports.PublicBudgetAllocation = exports.PublicBudgetUpdateDto = exports.PublicBudgetCreateDto = exports.PublicBudgetAllocationInput = exports.PUBLIC_ALLOCATIONS_MAX = exports.PUBLIC_BUDGET_NAME_MAX = exports.BUDGET_PERIODS = exports.EX_BUDGET_ID = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const public_expense_dto_1 = require("./public-expense.dto");
exports.EX_BUDGET_ID = '4c8e2a6f-1b3d-4f5a-9c7e-0a2b4d6f8e10';
exports.BUDGET_PERIODS = ['daily', 'weekly', 'monthly', 'yearly', 'custom'];
exports.PUBLIC_BUDGET_NAME_MAX = 200;
exports.PUBLIC_ALLOCATIONS_MAX = 100;
const DECIMAL = { type: String, pattern: '^\\d+(\\.\\d+)?$' };
const ISO_TS = { type: String, format: 'date-time' };
class PublicBudgetAllocationInput {
}
exports.PublicBudgetAllocationInput = PublicBudgetAllocationInput;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: public_expense_dto_1.EX.categoryId }),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], PublicBudgetAllocationInput.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, pattern: public_expense_dto_1.MONEY.source, example: '300.00' }),
    (0, public_expense_dto_1.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    __metadata("design:type", String)
], PublicBudgetAllocationInput.prototype, "amount", void 0);
class PublicBudgetCreateDto {
}
exports.PublicBudgetCreateDto = PublicBudgetCreateDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        type: String,
        minLength: 1,
        maxLength: exports.PUBLIC_BUDGET_NAME_MAX,
        example: 'Groceries',
    }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_BUDGET_NAME_MAX),
    __metadata("design:type", String)
], PublicBudgetCreateDto.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, pattern: public_expense_dto_1.MONEY.source, example: '1500.00' }),
    (0, public_expense_dto_1.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    __metadata("design:type", String)
], PublicBudgetCreateDto.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.CURRENCY.source, example: 'PLN' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicBudgetCreateDto.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: exports.BUDGET_PERIODS, example: 'monthly' }),
    (0, class_validator_1.IsIn)(exports.BUDGET_PERIODS),
    __metadata("design:type", String)
], PublicBudgetCreateDto.prototype, "period", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-11-01' }),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicBudgetCreateDto.prototype, "start_date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-11-30' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicBudgetCreateDto.prototype, "end_date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: 'integer', minimum: 1, maximum: 100, example: 80 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], PublicBudgetCreateDto.prototype, "alert_threshold", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: () => [PublicBudgetAllocationInput],
        maxItems: exports.PUBLIC_ALLOCATIONS_MAX,
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(exports.PUBLIC_ALLOCATIONS_MAX),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PublicBudgetAllocationInput),
    __metadata("design:type", Array)
], PublicBudgetCreateDto.prototype, "allocations", void 0);
class PublicBudgetUpdateDto {
}
exports.PublicBudgetUpdateDto = PublicBudgetUpdateDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: String,
        minLength: 1,
        maxLength: exports.PUBLIC_BUDGET_NAME_MAX,
        example: 'Food',
    }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(exports.PUBLIC_BUDGET_NAME_MAX),
    __metadata("design:type", String)
], PublicBudgetUpdateDto.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.MONEY.source, example: '1600.00' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, public_expense_dto_1.RawValue)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.MONEY, { message: 'amount must be a decimal string with at most 2 decimal places' }),
    __metadata("design:type", String)
], PublicBudgetUpdateDto.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.CURRENCY.source, example: 'EUR' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicBudgetUpdateDto.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, enum: exports.BUDGET_PERIODS, example: 'weekly' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsIn)(exports.BUDGET_PERIODS),
    __metadata("design:type", String)
], PublicBudgetUpdateDto.prototype, "period", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-11-01' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicBudgetUpdateDto.prototype, "start_date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'date', example: '2026-12-31' }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicBudgetUpdateDto.prototype, "end_date", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: 'integer', minimum: 1, maximum: 100, example: 90 }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], PublicBudgetUpdateDto.prototype, "alert_threshold", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: () => [PublicBudgetAllocationInput],
        maxItems: exports.PUBLIC_ALLOCATIONS_MAX,
    }),
    (0, public_expense_dto_1.NotNullIfPresent)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(exports.PUBLIC_ALLOCATIONS_MAX),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PublicBudgetAllocationInput),
    __metadata("design:type", Array)
], PublicBudgetUpdateDto.prototype, "allocations", void 0);
class PublicBudgetAllocation {
}
exports.PublicBudgetAllocation = PublicBudgetAllocation;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: public_expense_dto_1.EX.categoryId }),
    __metadata("design:type", String)
], PublicBudgetAllocation.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Food' }),
    __metadata("design:type", Object)
], PublicBudgetAllocation.prototype, "category_name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '300.00' }),
    __metadata("design:type", String)
], PublicBudgetAllocation.prototype, "amount", void 0);
class PublicBudgetProgress {
}
exports.PublicBudgetProgress = PublicBudgetProgress;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-11-01' }),
    __metadata("design:type", String)
], PublicBudgetProgress.prototype, "period_start", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-11-30' }),
    __metadata("design:type", String)
], PublicBudgetProgress.prototype, "period_end", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '412.30' }),
    __metadata("design:type", String)
], PublicBudgetProgress.prototype, "spent", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '1087.70' }),
    __metadata("design:type", String)
], PublicBudgetProgress.prototype, "remaining", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, example: 27.5 }),
    __metadata("design:type", Number)
], PublicBudgetProgress.prototype, "percent_used", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '1200.00' }),
    __metadata("design:type", String)
], PublicBudgetProgress.prototype, "projected_total", void 0);
class PublicBudget {
}
exports.PublicBudget = PublicBudget;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', example: exports.EX_BUDGET_ID }),
    __metadata("design:type", String)
], PublicBudget.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Groceries' }),
    __metadata("design:type", Object)
], PublicBudget.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '1500.00' }),
    __metadata("design:type", String)
], PublicBudget.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'PLN' }),
    __metadata("design:type", String)
], PublicBudget.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: exports.BUDGET_PERIODS, example: 'monthly' }),
    __metadata("design:type", String)
], PublicBudget.prototype, "period", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-11-01' }),
    __metadata("design:type", String)
], PublicBudget.prototype, "start_date", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', nullable: true, example: null }),
    __metadata("design:type", Object)
], PublicBudget.prototype, "end_date", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: 'integer', example: 80 }),
    __metadata("design:type", Number)
], PublicBudget.prototype, "alert_threshold", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: true }),
    __metadata("design:type", Boolean)
], PublicBudget.prototype, "is_active", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicBudgetAllocation] }),
    __metadata("design:type", Array)
], PublicBudget.prototype, "allocations", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicBudgetProgress }),
    __metadata("design:type", PublicBudgetProgress)
], PublicBudget.prototype, "progress", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String], example: [] }),
    __metadata("design:type", Array)
], PublicBudget.prototype, "encrypted_fields", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-11-01T09:00:00.000Z' }),
    __metadata("design:type", String)
], PublicBudget.prototype, "created_at", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...ISO_TS, example: '2026-11-01T09:00:00.000Z' }),
    __metadata("design:type", String)
], PublicBudget.prototype, "updated_at", void 0);
class PublicBudgetList {
}
exports.PublicBudgetList = PublicBudgetList;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicBudget] }),
    __metadata("design:type", Array)
], PublicBudgetList.prototype, "data", void 0);
//# sourceMappingURL=public-budget.dto.js.map