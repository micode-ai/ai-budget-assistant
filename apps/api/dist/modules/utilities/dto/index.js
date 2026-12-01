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
exports.UpsertUtilityReadingDto = exports.UTILITY_UNITS = exports.UTILITY_KINDS = void 0;
const class_validator_1 = require("class-validator");
exports.UTILITY_KINDS = ['electricity', 'gas', 'water', 'heating'];
exports.UTILITY_UNITS = ['kwh', 'm3', 'gj'];
class UpsertUtilityReadingDto {
}
exports.UpsertUtilityReadingDto = UpsertUtilityReadingDto;
__decorate([
    (0, class_validator_1.IsIn)(exports.UTILITY_KINDS),
    __metadata("design:type", Object)
], UpsertUtilityReadingDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 3 }),
    (0, class_validator_1.Min)(0.001),
    __metadata("design:type", Number)
], UpsertUtilityReadingDto.prototype, "consumption", void 0);
__decorate([
    (0, class_validator_1.IsIn)(exports.UTILITY_UNITS),
    __metadata("design:type", Object)
], UpsertUtilityReadingDto.prototype, "unit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", Object)
], UpsertUtilityReadingDto.prototype, "propertyLabel", void 0);
//# sourceMappingURL=index.js.map