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
exports.BulkPetCostDto = exports.SetPetCostDto = exports.UpdatePetDto = exports.CreatePetDto = exports.PetCategoryRuleDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const pet_history_util_1 = require("../pet-history.util");
class PetCategoryRuleDto {
}
exports.PetCategoryRuleDto = PetCategoryRuleDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], PetCategoryRuleDto.prototype, "categoryId", void 0);
__decorate([
    (0, class_validator_1.IsIn)(pet_history_util_1.PET_COST_KINDS),
    __metadata("design:type", String)
], PetCategoryRuleDto.prototype, "kind", void 0);
class CreatePetDto {
}
exports.CreatePetDto = CreatePetDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreatePetDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(pet_history_util_1.PET_SPECIES),
    __metadata("design:type", String)
], CreatePetDto.prototype, "species", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreatePetDto.prototype, "birthday", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreatePetDto.prototype, "nextVaccinationDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreatePetDto.prototype, "nextParasiteTreatmentDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(30),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PetCategoryRuleDto),
    __metadata("design:type", Array)
], CreatePetDto.prototype, "categoryRules", void 0);
class UpdatePetDto {
}
exports.UpdatePetDto = UpdatePetDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], UpdatePetDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(pet_history_util_1.PET_SPECIES),
    __metadata("design:type", String)
], UpdatePetDto.prototype, "species", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", Object)
], UpdatePetDto.prototype, "birthday", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", Object)
], UpdatePetDto.prototype, "nextVaccinationDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", Object)
], UpdatePetDto.prototype, "nextParasiteTreatmentDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(30),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PetCategoryRuleDto),
    __metadata("design:type", Array)
], UpdatePetDto.prototype, "categoryRules", void 0);
class SetPetCostDto {
}
exports.SetPetCostDto = SetPetCostDto;
__decorate([
    (0, class_validator_1.IsIn)(pet_history_util_1.PET_COST_KINDS),
    __metadata("design:type", String)
], SetPetCostDto.prototype, "kind", void 0);
class BulkPetCostDto {
}
exports.BulkPetCostDto = BulkPetCostDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(500),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], BulkPetCostDto.prototype, "expenseIds", void 0);
__decorate([
    (0, class_validator_1.IsIn)(pet_history_util_1.PET_COST_KINDS),
    __metadata("design:type", String)
], BulkPetCostDto.prototype, "kind", void 0);
//# sourceMappingURL=index.js.map