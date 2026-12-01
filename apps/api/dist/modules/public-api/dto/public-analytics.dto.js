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
exports.PublicAnalyticsMonthly = exports.PublicAnalyticsMonth = exports.PublicAnalyticsByCategory = exports.PublicAnalyticsCategoryAmount = exports.PublicAnalyticsSummary = exports.PublicAnalyticsByCategoryQueryDto = exports.PublicAnalyticsQueryDto = exports.ANALYTICS_MAX_MONTHS = exports.ANALYTICS_MAX_DAYS = exports.ANALYTICS_TYPES = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const public_expense_dto_1 = require("./public-expense.dto");
exports.ANALYTICS_TYPES = ['expense', 'income'];
exports.ANALYTICS_MAX_DAYS = 366;
exports.ANALYTICS_MAX_MONTHS = 24;
const SIGNED_DECIMAL = { type: String, pattern: '^-?\\d+\\.\\d{2}$' };
const DECIMAL = { type: String, pattern: '^\\d+\\.\\d{2}$' };
class PublicAnalyticsQueryDto {
}
exports.PublicAnalyticsQueryDto = PublicAnalyticsQueryDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-01' }),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicAnalyticsQueryDto.prototype, "from", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-31' }),
    (0, class_validator_1.Validate)(public_expense_dto_1.IsDateOnlyConstraint),
    __metadata("design:type", String)
], PublicAnalyticsQueryDto.prototype, "to", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, pattern: public_expense_dto_1.CURRENCY.source, example: 'PLN' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(public_expense_dto_1.CURRENCY, { message: 'currency must be a three-letter ISO 4217 code in upper case' }),
    __metadata("design:type", String)
], PublicAnalyticsQueryDto.prototype, "currency", void 0);
class PublicAnalyticsByCategoryQueryDto extends PublicAnalyticsQueryDto {
}
exports.PublicAnalyticsByCategoryQueryDto = PublicAnalyticsByCategoryQueryDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: exports.ANALYTICS_TYPES, default: 'expense', example: 'expense' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.ANALYTICS_TYPES),
    __metadata("design:type", String)
], PublicAnalyticsByCategoryQueryDto.prototype, "type", void 0);
class PublicAnalyticsEnvelope {
}
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'PLN' }),
    __metadata("design:type", String)
], PublicAnalyticsEnvelope.prototype, "currency", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-01' }),
    __metadata("design:type", String)
], PublicAnalyticsEnvelope.prototype, "from", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'date', example: '2026-10-31' }),
    __metadata("design:type", String)
], PublicAnalyticsEnvelope.prototype, "to", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: true }),
    __metadata("design:type", Boolean)
], PublicAnalyticsEnvelope.prototype, "fx_converted", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Boolean, example: false }),
    __metadata("design:type", Boolean)
], PublicAnalyticsEnvelope.prototype, "fx_approximate", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String], example: [] }),
    __metadata("design:type", Array)
], PublicAnalyticsEnvelope.prototype, "encrypted_fields", void 0);
class PublicAnalyticsSummary extends PublicAnalyticsEnvelope {
}
exports.PublicAnalyticsSummary = PublicAnalyticsSummary;
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '8200.00' }),
    __metadata("design:type", String)
], PublicAnalyticsSummary.prototype, "total_income", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '5310.45' }),
    __metadata("design:type", String)
], PublicAnalyticsSummary.prototype, "total_expenses", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...SIGNED_DECIMAL, example: '2889.55' }),
    __metadata("design:type", String)
], PublicAnalyticsSummary.prototype, "net", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: 'integer', example: 87 }),
    __metadata("design:type", Number)
], PublicAnalyticsSummary.prototype, "transaction_count", void 0);
class PublicAnalyticsCategoryAmount {
}
exports.PublicAnalyticsCategoryAmount = PublicAnalyticsCategoryAmount;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, format: 'uuid', nullable: true, example: public_expense_dto_1.EX.categoryId }),
    __metadata("design:type", Object)
], PublicAnalyticsCategoryAmount.prototype, "category_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, nullable: true, example: 'Food' }),
    __metadata("design:type", Object)
], PublicAnalyticsCategoryAmount.prototype, "category_name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '1240.30' }),
    __metadata("design:type", String)
], PublicAnalyticsCategoryAmount.prototype, "amount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, example: 0.2336 }),
    __metadata("design:type", Number)
], PublicAnalyticsCategoryAmount.prototype, "share", void 0);
class PublicAnalyticsByCategory extends PublicAnalyticsEnvelope {
}
exports.PublicAnalyticsByCategory = PublicAnalyticsByCategory;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicAnalyticsCategoryAmount] }),
    __metadata("design:type", Array)
], PublicAnalyticsByCategory.prototype, "data", void 0);
class PublicAnalyticsMonth {
}
exports.PublicAnalyticsMonth = PublicAnalyticsMonth;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, pattern: '^\\d{4}-\\d{2}$', example: '2026-10' }),
    __metadata("design:type", String)
], PublicAnalyticsMonth.prototype, "month", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '8200.00' }),
    __metadata("design:type", String)
], PublicAnalyticsMonth.prototype, "income", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...DECIMAL, example: '5310.45' }),
    __metadata("design:type", String)
], PublicAnalyticsMonth.prototype, "expenses", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ ...SIGNED_DECIMAL, example: '2889.55' }),
    __metadata("design:type", String)
], PublicAnalyticsMonth.prototype, "net", void 0);
class PublicAnalyticsMonthly extends PublicAnalyticsEnvelope {
}
exports.PublicAnalyticsMonthly = PublicAnalyticsMonthly;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => [PublicAnalyticsMonth] }),
    __metadata("design:type", Array)
], PublicAnalyticsMonthly.prototype, "data", void 0);
//# sourceMappingURL=public-analytics.dto.js.map