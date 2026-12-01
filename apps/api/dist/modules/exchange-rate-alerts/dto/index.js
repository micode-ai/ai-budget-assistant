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
exports.CreateExchangeRateWatchDto = void 0;
const class_validator_1 = require("class-validator");
class CreateExchangeRateWatchDto {
}
exports.CreateExchangeRateWatchDto = CreateExchangeRateWatchDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateExchangeRateWatchDto.prototype, "fromCurrency", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateExchangeRateWatchDto.prototype, "toCurrency", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.000001),
    (0, class_validator_1.Max)(999999),
    __metadata("design:type", Number)
], CreateExchangeRateWatchDto.prototype, "targetRate", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['above', 'below']),
    __metadata("design:type", String)
], CreateExchangeRateWatchDto.prototype, "direction", void 0);
//# sourceMappingURL=index.js.map