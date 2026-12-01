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
exports.PortfolioAnalyticsRequestDto = exports.UpdateInvestmentTransactionDto = exports.CreateInvestmentTransactionDto = exports.CreatePortfolioHoldingDto = void 0;
const class_validator_1 = require("class-validator");
class CreatePortfolioHoldingDto {
}
exports.CreatePortfolioHoldingDto = CreatePortfolioHoldingDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "localId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "assetSymbol", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "assetName", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(['stock', 'crypto', 'etf', 'bond', 'commodity']),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "assetType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "assetExchange", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "assetCurrency", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePortfolioHoldingDto.prototype, "notes", void 0);
class CreateInvestmentTransactionDto {
}
exports.CreateInvestmentTransactionDto = CreateInvestmentTransactionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateInvestmentTransactionDto.prototype, "localId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateInvestmentTransactionDto.prototype, "holdingId", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(['buy', 'sell']),
    __metadata("design:type", String)
], CreateInvestmentTransactionDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CreateInvestmentTransactionDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CreateInvestmentTransactionDto.prototype, "pricePerUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], CreateInvestmentTransactionDto.prototype, "fee", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateInvestmentTransactionDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Max)(500),
    __metadata("design:type", String)
], CreateInvestmentTransactionDto.prototype, "notes", void 0);
class UpdateInvestmentTransactionDto {
}
exports.UpdateInvestmentTransactionDto = UpdateInvestmentTransactionDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], UpdateInvestmentTransactionDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], UpdateInvestmentTransactionDto.prototype, "pricePerUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], UpdateInvestmentTransactionDto.prototype, "fee", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateInvestmentTransactionDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateInvestmentTransactionDto.prototype, "notes", void 0);
class PortfolioAnalyticsRequestDto {
}
exports.PortfolioAnalyticsRequestDto = PortfolioAnalyticsRequestDto;
__decorate([
    (0, class_validator_1.IsEnum)(['week', 'month', 'quarter', 'year', 'all']),
    __metadata("design:type", String)
], PortfolioAnalyticsRequestDto.prototype, "period", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortfolioAnalyticsRequestDto.prototype, "benchmark", void 0);
//# sourceMappingURL=index.js.map